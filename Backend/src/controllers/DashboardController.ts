import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';

export class DashboardController {
  async getStats(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: 'Não autorizado' });
      }

      // Parallel queries for stats
      const [tasksCount, remindersCount] = await Promise.all([
        // Tarefas na fila de atendimento do usuário atual 
        // (Status != DONE e Status != ARCHIVED)
        prisma.task.count({
          where: {
            assigneeId: userId,
            status: {
              notIn: ['DONE', 'ARCHIVED']
            }
          }
        }),

        // Lembretes ativos do usuário atual
        prisma.reminder.count({
          where: {
            userId: userId,
            done: false
          }
        })
      ]);

      // Valores provisórios até as fases 5 e 6 serem integradas
      const articlesCount = 42;
      const inventoryCount = 46;

      return res.json({
        tasksCount,
        remindersCount,
        articlesCount,
        inventoryCount
      });
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
      return res.status(500).json({ error: 'Erro ao buscar estatísticas' });
    }
  }
}
