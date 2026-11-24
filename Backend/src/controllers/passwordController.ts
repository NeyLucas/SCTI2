import { Response } from 'express';
import { z } from 'zod';
import { prisma } from '../server';
import { encrypt, decrypt } from '../utils/cryptoUtils';
import { AuthRequest } from '../middlewares/authMiddleware';

const createPasswordSchema = z.object({
  vaultId: z.string({ message: 'Cofre é obrigatório.' }).uuid('Cofre inválido.'),
  title: z.string({ message: 'Título é obrigatório.' }).trim().min(1, 'Título é obrigatório.'),
  password: z.string({ message: 'Senha é obrigatória.' }).min(1, 'Senha é obrigatória.'),
  categoryId: z.string({ message: 'Categoria é obrigatória.' }).uuid('Categoria inválida.'),
  username: z.string().trim().nullable().optional(),
  url: z.string().trim().nullable().optional(),
  notes: z.string().trim().nullable().optional(),
});

const updatePasswordSchema = z.object({
  title: z.string().trim().min(1, 'Título é obrigatório.').optional(),
  password: z.string().min(1, 'Senha não pode ser vazia.').optional(),
  categoryId: z.string().uuid('Categoria inválida.').optional(),
  username: z.string().trim().nullable().optional(),
  url: z.string().trim().nullable().optional(),
  notes: z.string().trim().nullable().optional(),
});

function toNullableTrimmed(val: string | null | undefined): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export const getPasswords = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Não autorizado.' });
    }

    const vaultId =
      typeof req.query.vaultId === 'string' && req.query.vaultId.trim()
        ? req.query.vaultId.trim()
        : null;

    if (vaultId) {
      const membership = await prisma.passwordVaultMember.findUnique({
        where: {
          vaultId_userId: {
            vaultId,
            userId: req.user.userId,
          },
        },
      });

      if (!membership) {
        return res.status(403).json({
          error: 'Acesso negado. Você não possui acesso a este cofre.',
        });
      }

      const passwords = await prisma.password.findMany({
        where: { vaultId },
        include: {
          category: true,
          vault: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
      });

      return res.json(
        passwords.map((pwd) => ({
          ...pwd,
          password: decrypt(pwd.password),
        }))
      );
    }

    const memberships = await prisma.passwordVaultMember.findMany({
      where: { userId: req.user.userId },
      select: { vaultId: true },
    });

    const memberVaultIds = memberships.map((m) => m.vaultId);
    if (memberVaultIds.length === 0) {
      return res.json([]);
    }

    const passwords = await prisma.password.findMany({
      where: {
        vaultId: { in: memberVaultIds },
      },
      include: {
        category: true,
        vault: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return res.json(
      passwords.map((pwd) => ({
        ...pwd,
        password: decrypt(pwd.password),
      }))
    );
  } catch (error) {
    console.error('Error fetching passwords:', error);
    return res.status(500).json({ error: 'Falha ao buscar credenciais.' });
  }
};

export const createPassword = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Não autorizado.' });
    }

    const parsed = createPasswordSchema.parse(req.body);

    const membership = await prisma.passwordVaultMember.findUnique({
      where: {
        vaultId_userId: {
          vaultId: parsed.vaultId,
          userId: req.user.userId,
        },
      },
    });

    if (!membership || (membership.role !== 'MANAGER' && membership.role !== 'EDITOR')) {
      return res.status(403).json({
        error: 'Acesso negado. Apenas gerentes ou editores do cofre podem criar credenciais.',
      });
    }

    const category = await prisma.passwordCategory.findUnique({
      where: { id: parsed.categoryId },
    });

    if (!category || category.vaultId !== parsed.vaultId) {
      return res.status(400).json({
        error: 'Categoria inválida ou não pertence a este cofre.',
      });
    }

    const newPwd = await prisma.password.create({
      data: {
        vaultId: parsed.vaultId,
        title: parsed.title,
        username: toNullableTrimmed(parsed.username),
        password: encrypt(parsed.password),
        url: toNullableTrimmed(parsed.url),
        notes: toNullableTrimmed(parsed.notes),
        categoryId: parsed.categoryId,
      },
      include: {
        category: true,
        vault: { select: { id: true, name: true } },
      },
    });

    return res.status(201).json({
      ...newPwd,
      password: decrypt(newPwd.password),
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: error.issues[0]?.message || 'Dados inválidos.',
      });
    }
    console.error('Error creating password:', error);
    return res.status(500).json({ error: 'Falha ao criar credencial.' });
  }
};

export const updatePassword = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Não autorizado.' });
    }

    const id = String(req.params.id);
    const parsed = updatePasswordSchema.parse(req.body);

    const existing = await prisma.password.findUnique({
      where: { id },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Credencial não encontrada.' });
    }

    const membership = await prisma.passwordVaultMember.findUnique({
      where: {
        vaultId_userId: {
          vaultId: existing.vaultId,
          userId: req.user.userId,
        },
      },
    });

    if (!membership || (membership.role !== 'MANAGER' && membership.role !== 'EDITOR')) {
      return res.status(403).json({
        error: 'Acesso negado. Apenas gerentes ou editores do cofre podem editar credenciais.',
      });
    }

    if (parsed.categoryId !== undefined) {
      const category = await prisma.passwordCategory.findUnique({
        where: { id: parsed.categoryId },
      });

      if (!category || category.vaultId !== existing.vaultId) {
        return res.status(400).json({
          error: 'Categoria inválida ou não pertence ao cofre desta credencial.',
        });
      }
    }

    const dataToUpdate: any = {};
    if (parsed.title !== undefined) dataToUpdate.title = parsed.title;
    if (parsed.username !== undefined) dataToUpdate.username = toNullableTrimmed(parsed.username);
    if (parsed.url !== undefined) dataToUpdate.url = toNullableTrimmed(parsed.url);
    if (parsed.notes !== undefined) dataToUpdate.notes = toNullableTrimmed(parsed.notes);
    if (parsed.categoryId !== undefined) dataToUpdate.categoryId = parsed.categoryId;
    if (parsed.password !== undefined) {
      dataToUpdate.password = encrypt(parsed.password);
    }

    const updatedPwd = await prisma.password.update({
      where: { id },
      data: dataToUpdate,
      include: {
        category: true,
        vault: { select: { id: true, name: true } },
      },
    });

    return res.json({
      ...updatedPwd,
      password: decrypt(updatedPwd.password),
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: error.issues[0]?.message || 'Dados inválidos.',
      });
    }
    if (error?.code === 'P2025') {
      return res.status(404).json({ error: 'Credencial não encontrada.' });
    }
    console.error('Error updating password:', error);
    return res.status(500).json({ error: 'Falha ao atualizar credencial.' });
  }
};

export const deletePassword = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Não autorizado.' });
    }

    const id = String(req.params.id);

    const existing = await prisma.password.findUnique({
      where: { id },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Credencial não encontrada.' });
    }

    const membership = await prisma.passwordVaultMember.findUnique({
      where: {
        vaultId_userId: {
          vaultId: existing.vaultId,
          userId: req.user.userId,
        },
      },
    });

    if (!membership || membership.role !== 'MANAGER') {
      return res.status(403).json({
        error: 'Acesso negado. Apenas gerentes do cofre podem excluir credenciais.',
      });
    }

    await prisma.password.delete({ where: { id } });
    return res.json({ success: true });
  } catch (error: any) {
    if (error?.code === 'P2025') {
      return res.status(404).json({ error: 'Credencial não encontrada.' });
    }
    console.error('Error deleting password:', error);
    return res.status(500).json({ error: 'Falha ao excluir credencial.' });
  }
};
