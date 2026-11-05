import { Request, Response } from 'express';
import { prisma } from '../server';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { getIO } from '../lib/socket';

const createUserSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  role: z.enum(['ADMIN', 'SUPERVISOR', 'ASSISTENTE', 'AUXILIAR', 'ESTAGIARIO', 'APRENDIZ']),
  isAdmin: z.boolean().optional(),
});

const updateUserSchema = z.object({
  name: z.string().min(2).optional(),
  email: z.string().email().optional(),
  role: z.enum(['ADMIN', 'SUPERVISOR', 'ASSISTENTE', 'AUXILIAR', 'ESTAGIARIO', 'APRENDIZ']).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  isAdmin: z.boolean().optional(),
});

export const listUsers = async (req: Request, res: Response) => {
  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true, role: true, status: true, isAdmin: true, mustChangePassword: true, avatar: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
  });
  
  const firstAdmin = await prisma.user.findFirst({ orderBy: { createdAt: 'asc' } });
  
  const mappedUsers = users.map(u => ({
    ...u,
    isGlobalAdmin: firstAdmin && u.id === firstAdmin.id
  }));

  return res.json({ users: mappedUsers });
};

const getDefaultPassword = async () => {
  const setting = await prisma.appSetting.findUnique({ where: { key: 'DEFAULT_PASSWORD' } });
  return setting?.value || 'padrao';
};

export const createUser = async (req: Request, res: Response) => {
  const { name, email, role, isAdmin = false } = createUserSchema.parse(req.body);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return res.status(400).json({ error: 'Email já cadastrado.' });
  }

  const defaultPassword = await getDefaultPassword();
  const hashedPassword = await bcrypt.hash(defaultPassword, 10);

  const user = await prisma.user.create({
    data: { 
      name, 
      email, 
      password: hashedPassword, 
      role, 
      isAdmin,
      mustChangePassword: true,
      status: 'ACTIVE'
    },
    select: { id: true, name: true, email: true, role: true, status: true, isAdmin: true, avatar: true, createdAt: true },
  });

  return res.status(201).json({ user });
};

export const updateUser = async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const data = updateUserSchema.parse(req.body);

  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: 'Usuário não encontrado' });

  const firstAdmin = await prisma.user.findFirst({ orderBy: { createdAt: 'asc' } });
  if (firstAdmin && existing.id === firstAdmin.id) {
    return res.status(403).json({ error: 'O Administrador Global não pode ser editado.' });
  }

  // Se estiver removendo privilégio de admin ou inativando, verificar se não é o último admin
  if (data.status === 'INACTIVE' || data.isAdmin === false || (data.role && data.role !== 'ADMIN' && existing.role === 'ADMIN')) {
    const adminCount = await prisma.user.count({
      where: {
        id: { not: id },
        status: 'ACTIVE',
        OR: [{ isAdmin: true }, { role: 'ADMIN' }]
      }
    });
    if (adminCount === 0) {
      return res.status(400).json({ error: 'Não é possível remover privilégios ou inativar o único administrador ativo do sistema.' });
    }
  }

  if (data.email && data.email !== existing.email) {
    const emailInUse = await prisma.user.findUnique({ where: { email: data.email } });
    if (emailInUse) return res.status(400).json({ error: 'E-mail já está em uso' });
  }

  const updatedUser = await prisma.user.update({
    where: { id },
    data,
    select: { id: true, name: true, email: true, role: true, status: true, isAdmin: true, avatar: true, createdAt: true },
  });

  try {
    getIO().emit('user:updated', updatedUser);
  } catch (err) {
    console.warn('Socket not available to emit user:updated:', err);
  }

  return res.json({ user: updatedUser });
};

export const resetPassword = async (req: Request, res: Response) => {
  const id = req.params.id as string;
  
  const firstAdmin = await prisma.user.findFirst({ orderBy: { createdAt: 'asc' } });
  if (firstAdmin && id === firstAdmin.id) {
    return res.status(403).json({ error: 'A senha do Administrador Global não pode ser redefinida por aqui.' });
  }
  
  const defaultPassword = await getDefaultPassword();
  const hashedPassword = await bcrypt.hash(defaultPassword, 10);

  await prisma.user.update({
    where: { id },
    data: {
      password: hashedPassword,
      mustChangePassword: true
    }
  });

  return res.json({ message: 'Senha redefinida para a senha padrão com sucesso.' });
};

export const deleteUser = async (req: Request, res: Response) => {
  const id = req.params.id as string;
  
  const firstAdmin = await prisma.user.findFirst({ orderBy: { createdAt: 'asc' } });
  if (firstAdmin && id === firstAdmin.id) {
    return res.status(403).json({ error: 'O Administrador Global não pode ser excluído.' });
  }
  // @ts-ignore req.user comes from authMiddleware
  const currentUserId = req.user?.userId;

  if (id === currentUserId) {
    return res.status(400).json({ error: 'Não é possível excluir a própria conta.' });
  }

  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: 'Usuário não encontrado' });

  if (existing.isAdmin || existing.role === 'ADMIN') {
    const adminCount = await prisma.user.count({
      where: {
        id: { not: id },
        status: 'ACTIVE',
        OR: [{ isAdmin: true }, { role: 'ADMIN' }]
      }
    });
    if (adminCount === 0) {
      return res.status(400).json({ error: 'Não é possível excluir o único administrador ativo do sistema.' });
    }
  }

  await prisma.user.delete({ where: { id } });

  return res.status(204).send();
};
