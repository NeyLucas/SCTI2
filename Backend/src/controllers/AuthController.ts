import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { prisma } from '../server';
import { signToken } from '../lib/jwt';
import { AuthRequest } from '../middlewares/authMiddleware';
import { getIO } from '../lib/socket';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, "Senha é obrigatória"),
});

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(1),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(1),
});

const setupSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  
  newPassword: z.string().min(1),
});

export const login = async (req: Request, res: Response) => {
  const { email, password } = loginSchema.parse(req.body);

  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    return res.status(401).json({ error: 'Usuário não cadastrado' });
  }

  if (user.status === 'INACTIVE') {
    return res.status(403).json({ error: 'Conta inativa. Contate o administrador.' });
  }

  const validPassword = await bcrypt.compare(password, user.password);
  if (!validPassword) {
    return res.status(401).json({ error: 'Senha incorreta' });
  }

  const token = signToken(user.id, user.role, user.isAdmin);

  return res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      isAdmin: user.isAdmin,
      mustChangePassword: user.mustChangePassword,
      avatar: user.avatar
    },
  });
};

export const changePassword = async (req: AuthRequest, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) {
    return res.status(401).json({ error: 'Não autorizado' });
  }

  const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);

  const setting = await prisma.appSetting.findUnique({ where: { key: 'MIN_PASSWORD_LENGTH' } });
  const minLength = setting ? parseInt(setting.value, 10) : 6;

  if (newPassword.length < minLength) {
    return res.status(400).json({ error: `A nova senha deve ter no mínimo ${minLength} caracteres.` });
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    return res.status(404).json({ error: 'Usuário não encontrado' });
  }

  const validPassword = await bcrypt.compare(currentPassword, user.password);
  if (!validPassword) {
    return res.status(400).json({ error: 'Senha atual incorreta' });
  }

  const hashedNewPassword = await bcrypt.hash(newPassword, 10);

  await prisma.user.update({
    where: { id: userId },
    data: {
      password: hashedNewPassword,
      mustChangePassword: false
    }
  });

  return res.json({ message: 'Senha atualizada com sucesso' });
};

export const register = async (req: Request, res: Response) => {
  const { name, email, password } = registerSchema.parse(req.body);

  const setting = await prisma.appSetting.findUnique({ where: { key: 'MIN_PASSWORD_LENGTH' } });
  const minLength = setting ? parseInt(setting.value, 10) : 6;

  if (password.length < minLength) {
    return res.status(400).json({ error: `A senha deve ter no mínimo ${minLength} caracteres.` });
  }

  const userExists = await prisma.user.findUnique({
    where: { email },
  });

  if (userExists) {
    return res.status(400).json({ error: 'Email já cadastrado' });
  }

  // Verifica se é o primeiro usuário do sistema. Se for, torna ADMIN.
  const totalUsers = await prisma.user.count();
  const role = totalUsers === 0 ? 'ADMIN' : 'APRENDIZ';
  const isAdmin = totalUsers === 0;
  const mustChangePassword = totalUsers > 0;

  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: {
      name,
      email,
      password: hashedPassword,
      role,
      isAdmin,
      mustChangePassword,
      status: 'ACTIVE'
    },
  });

  const token = signToken(user.id, user.role, user.isAdmin);

  return res.status(201).json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      isAdmin: user.isAdmin,
      mustChangePassword: user.mustChangePassword,
      avatar: user.avatar
    },
  });
};

export const getSetupStatus = async (req: Request, res: Response) => {
  const totalUsers = await prisma.user.count();
  return res.json({ requiresSetup: totalUsers === 0 });
};

export const setupSystem = async (req: Request, res: Response) => {
  const totalUsers = await prisma.user.count();
  if (totalUsers > 0) {
    return res.status(403).json({ error: 'Sistema já configurado' });
  }

  const { name, email, newPassword } = setupSchema.parse(req.body);

  const minLengthSetting = await prisma.appSetting.findUnique({ where: { key: 'MIN_PASSWORD_LENGTH' } });
  const minLength = minLengthSetting ? parseInt(minLengthSetting.value, 10) : 6;

  if (newPassword.length < minLength) {
    return res.status(400).json({ error: `A nova senha deve ter no mínimo ${minLength} caracteres.` });
  }

  const hashedPassword = await bcrypt.hash(newPassword, 10);

  const user = await prisma.user.create({
    data: {
      name,
      email,
      password: hashedPassword,
      role: 'ADMIN',
      isAdmin: true,
      mustChangePassword: false,
      status: 'ACTIVE'
    },
  });

  const token = signToken(user.id, user.role, user.isAdmin);

  // Initialize DEFAULT_PASSWORD securely so it never falls back
  const defaultPasswordStr = 'padrao';
  await prisma.appSetting.upsert({
    where: { key: 'DEFAULT_PASSWORD' },
    update: { value: defaultPasswordStr },
    create: { key: 'DEFAULT_PASSWORD', value: defaultPasswordStr }
  });

  return res.status(201).json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      isAdmin: user.isAdmin,
      mustChangePassword: user.mustChangePassword,
      avatar: user.avatar
    },
  });
};

export const getMe = async (req: AuthRequest, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) {
    return res.status(401).json({ error: 'Não autorizado' });
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, role: true, status: true, isAdmin: true, mustChangePassword: true, avatar: true, createdAt: true },
  });

  if (!user) {
    return res.status(404).json({ error: 'Usuário não encontrado' });
  }

  return res.json({ user });
};

export const updateMe = async (req: AuthRequest, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) {
    return res.status(401).json({ error: 'Não autorizado' });
  }

  const { name } = req.body;
  const file = req.file;

  const dataToUpdate: any = {};
  if (name) dataToUpdate.name = name;
  if (file) {
    dataToUpdate.avatar = `/uploads/${file.filename}`;
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data: dataToUpdate,
    select: { id: true, name: true, email: true, role: true, status: true, isAdmin: true, mustChangePassword: true, avatar: true, createdAt: true },
  });

  try {
    getIO().emit('user:updated', user);
  } catch (err) {
    console.warn('Socket not available to emit user:updated:', err);
  }

  return res.json({ user });
};
