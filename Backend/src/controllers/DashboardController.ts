import { Response } from 'express';
import { prisma } from '../server';
import { AuthRequest } from '../middlewares/authMiddleware';

export class DashboardController {
  async getStats(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        return res.status(401).json({ error: 'Não autorizado' });
      }

      const [tasksCount, remindersCount, articlesCount, inventoryCount] = await Promise.all([
        prisma.task.count({
          where: {
            assigneeId: userId,
            status: {
              notIn: ['DONE', 'ARCHIVED']
            }
          }
        }),
        prisma.reminder.count({
          where: {
            userId: userId,
            done: false
          }
        }),
        prisma.knowledgeArticle.count(),
        prisma.inventoryItem.aggregate({
          _sum: {
            qtyTotal: true
          }
        })
      ]);

      const totalInventory = inventoryCount._sum.qtyTotal || 0;

      return res.json({
        tasksCount,
        remindersCount,
        articlesCount,
        inventoryCount: totalInventory
      });
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
      return res.status(500).json({ error: 'Erro ao buscar estatísticas' });
    }
  }
}
