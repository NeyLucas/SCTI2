import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';

export class ReminderController {
  async getReminders(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Não autorizado' });
      }

      const reminders = await prisma.reminder.findMany({
        where: { userId },
        orderBy: [
          { done: 'asc' },
          { createdAt: 'desc' }
        ]
      });

      return res.json(reminders);
    } catch (error) {
      console.error('Error fetching reminders:', error);
      return res.status(500).json({ error: 'Erro ao buscar lembretes' });
    }
  }

  async createReminder(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      const { title } = req.body;

      if (!userId) return res.status(401).json({ error: 'Não autorizado' });
      if (!title) return res.status(400).json({ error: 'Título é obrigatório' });

      const reminder = await prisma.reminder.create({
        data: {
          title,
          date: new Date(),
          userId
        }
      });

      return res.status(201).json(reminder);
    } catch (error) {
      console.error('Error creating reminder:', error);
      return res.status(500).json({ error: 'Erro ao criar lembrete' });
    }
  }

  async updateReminder(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      const { id } = req.params;
      const { title, done } = req.body;

      if (!userId) return res.status(401).json({ error: 'Não autorizado' });

      // Verifies if the reminder exists and belongs to the user
      const existing = await prisma.reminder.findFirst({
        where: { id, userId }
      });

      if (!existing) {
        return res.status(404).json({ error: 'Lembrete não encontrado' });
      }

      const reminder = await prisma.reminder.update({
        where: { id },
        data: {
          title: title !== undefined ? title : existing.title,
          done: done !== undefined ? done : existing.done
        }
      });

      return res.json(reminder);
    } catch (error) {
      console.error('Error updating reminder:', error);
      return res.status(500).json({ error: 'Erro ao atualizar lembrete' });
    }
  }

  async deleteReminder(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      const { id } = req.params;

      if (!userId) return res.status(401).json({ error: 'Não autorizado' });

      const existing = await prisma.reminder.findFirst({
        where: { id, userId }
      });

      if (!existing) {
        return res.status(404).json({ error: 'Lembrete não encontrado' });
      }

      await prisma.reminder.delete({
        where: { id }
      });

      return res.status(204).send();
    } catch (error) {
      console.error('Error deleting reminder:', error);
      return res.status(500).json({ error: 'Erro ao excluir lembrete' });
    }
  }
}
