import { Response } from 'express';
import { AuthRequest } from '../middlewares/authMiddleware';
import { prisma } from '../server';
import { getIO } from '../lib/socket';

export class NotificationController {
  
  static async getUserNotifications(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        return res.status(401).json({ error: 'Não autorizado' });
      }

      const notifications = await prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 50 // Limit to last 50 for performance
      });

      const unreadCount = await prisma.notification.count({
        where: { userId, read: false }
      });

      return res.json({ notifications, unreadCount });
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: 'Erro ao buscar notificações' });
    }
  }

  static async markAsRead(req: AuthRequest, res: Response) {
    try {
      const id = req.params.id as string;
      const userId = req.user?.userId;

      if (!userId) {
        return res.status(401).json({ error: 'Não autorizado' });
      }

      const notification = await prisma.notification.updateMany({
        where: { id, userId },
        data: { read: true }
      });

      return res.json({ success: true, count: notification.count });
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: 'Erro ao atualizar notificação' });
    }
  }

  static async markAllAsRead(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        return res.status(401).json({ error: 'Não autorizado' });
      }

      const updated = await prisma.notification.updateMany({
        where: { userId, read: false },
        data: { read: true }
      });

      return res.json({ success: true, updatedCount: updated.count });
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: 'Erro ao atualizar notificações' });
    }
  }

  // Helper method to create notification and emit socket event
  static async createNotification({ 
    userId, 
    title, 
    content, 
    type = 'INFO', 
    link = null, 
    entityId = null 
  }: { 
    userId: string, 
    title: string, 
    content: string, 
    type?: any, 
    link?: string | null, 
    entityId?: string | null 
  }) {
    try {
      // Prevent duplicates based on entityId and type if provided
      if (entityId) {
        const existing = await prisma.notification.findFirst({
          where: { userId, entityId, type }
        });
        if (existing) return existing;
      }

      const notification = await prisma.notification.create({
        data: {
          userId,
          title,
          content,
          type,
          link,
          entityId
        }
      });

      // Emit real-time event
      try {
        const io = getIO();
        io.to(userId).emit('new_notification', notification);
      } catch (socketError) {
        console.error('Socket emission failed:', socketError);
      }

      return notification;
    } catch (error) {
      console.error('Failed to create notification:', error);
      return null;
    }
  }
}
