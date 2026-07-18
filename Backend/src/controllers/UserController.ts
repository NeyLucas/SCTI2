import { Request, Response } from 'express';
import { prisma } from '../server';
import bcrypt from 'bcrypt';
import { z } from 'zod';

const createUserSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(['ADMIN', 'SUPERVISOR', 'ASSISTENTE', 'AUXILIAR', 'ESTAGIARIO', 'APRENDIZ']),
});

export const listUsers = async (req: Request, res: Response) => {
  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true, role: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
  });
  return res.json({ users });
};

export const createUser = async (req: Request, res: Response) => {
  const { name, email, password, role } = createUserSchema.parse(req.body);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return res.status(400).json({ error: 'Email já cadastrado.' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: { name, email, password: hashedPassword, role },
    select: { id: true, name: true, email: true, role: true, createdAt: true },
  });

  return res.status(201).json({ user });
};

export const deleteUser = async (req: Request, res: Response) => {
  const id = req.params.id as string;

  await prisma.user.delete({ where: { id } });

  return res.status(204).send();
};
