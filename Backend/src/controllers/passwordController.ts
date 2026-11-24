import { Response } from 'express';
import { prisma } from '../server';
import { encrypt, decrypt } from '../utils/cryptoUtils';
import { AuthRequest } from '../middlewares/authMiddleware';

export const getPasswords = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Não autorizado.' });
    }

    const vaultId = typeof req.query.vaultId === 'string' && req.query.vaultId.trim()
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

    const { vaultId, title, username, password, url, notes, categoryId } = req.body;

    if (!vaultId || !title || !password || !categoryId) {
      return res.status(400).json({
        error: 'Campos obrigatórios ausentes (vaultId, title, password, categoryId).',
      });
    }

    const membership = await prisma.passwordVaultMember.findUnique({
      where: {
        vaultId_userId: {
          vaultId: String(vaultId),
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
      where: { id: String(categoryId) },
    });

    if (!category || category.vaultId !== String(vaultId)) {
      return res.status(400).json({
        error: 'Categoria inválida ou não pertence a este cofre.',
      });
    }

    const newPwd = await prisma.password.create({
      data: {
        vaultId: String(vaultId),
        title: String(title).trim(),
        username: username ? String(username).trim() : null,
        password: encrypt(String(password)),
        url: url ? String(url).trim() : null,
        notes: notes ? String(notes).trim() : null,
        categoryId: String(categoryId),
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
  } catch (error) {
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
    const { title, username, password, url, notes, categoryId } = req.body;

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

    if (categoryId) {
      const category = await prisma.passwordCategory.findUnique({
        where: { id: String(categoryId) },
      });

      if (!category || category.vaultId !== existing.vaultId) {
        return res.status(400).json({
          error: 'Categoria inválida ou não pertence ao cofre desta credencial.',
        });
      }
    }

    const dataToUpdate: any = {};
    if (title !== undefined) dataToUpdate.title = String(title).trim();
    if (username !== undefined) dataToUpdate.username = username ? String(username).trim() : null;
    if (url !== undefined) dataToUpdate.url = url ? String(url).trim() : null;
    if (notes !== undefined) dataToUpdate.notes = notes ? String(notes).trim() : null;
    if (categoryId !== undefined) dataToUpdate.categoryId = String(categoryId);
    if (password) {
      dataToUpdate.password = encrypt(String(password));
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
  } catch (error) {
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
  } catch (error) {
    console.error('Error deleting password:', error);
    return res.status(500).json({ error: 'Falha ao excluir credencial.' });
  }
};
