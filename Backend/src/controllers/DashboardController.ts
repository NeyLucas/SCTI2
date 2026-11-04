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

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const [tasksCount, remindersCount, articlesCount, inventoryCount, contractsCount] = await Promise.all([
        prisma.task.count({
          where: {
            assigneeId: userId,
            status: {
              notIn: ['DONE', 'ARCHIVED']
            }
          }
        }).catch(() => 0),
        prisma.reminder.count({
          where: {
            userId: userId,
            done: false
          }
        }).catch(() => 0),
        prisma.knowledgeArticle.count().catch(() => 0),
        prisma.inventoryItem.aggregate({
          _sum: {
            qtyTotal: true
          }
        }).catch(() => ({ _sum: { qtyTotal: 0 } })),
        prisma.contract.count({
          where: {
            status: 'ACTIVE',
            OR: [
              { endDate: null },
              { endDate: { gte: today } }
            ]
          }
        }).catch(() => 0)
      ]);

      const totalInventory = inventoryCount._sum.qtyTotal || 0;

      return res.json({
        tasksCount,
        remindersCount,
        articlesCount,
        inventoryCount: totalInventory,
        contractsCount
      });
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
      return res.status(500).json({ error: 'Erro ao buscar estatísticas' });
    }
  }
}
