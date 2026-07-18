import { Request, Response } from 'express';
import { prisma } from '../server';
import { AuthRequest } from '../middlewares/authMiddleware';

export const getReminders = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    const reminders = await prisma.reminder.findMany({
      where: { userId },
      orderBy: { date: 'asc' }
    });
    res.json(reminders);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao buscar lembretes.' });
  }
};

export const createReminder = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Não autorizado.' });

    const { title, date } = req.body;
    
    const reminder = await prisma.reminder.create({
      data: {
        title,
        date: new Date(date),
        userId
      }
    });

    res.status(201).json(reminder);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao criar lembrete.' });
  }
};

export const deleteReminder = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id;
    const userId = req.user?.userId;

    const reminder = await prisma.reminder.findUnique({ where: { id: id as string } });
    if (!reminder || reminder.userId !== userId) {
      return res.status(404).json({ error: 'Lembrete não encontrado.' });
    }

    await prisma.reminder.delete({ where: { id: id as string } });
    res.json({ message: 'Lembrete removido com sucesso.' });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao deletar lembrete.' });
  }
};
