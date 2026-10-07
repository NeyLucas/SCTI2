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

      // Retorna as notificações existentes do usuário (ordenadas por data recente)
      const notifications = await prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 50
      });

      const unreadCount = await prisma.notification.count({
        where: { userId }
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

      // Apaga a notificação do banco de dados quando ela é marcada como lida
      const deleted = await prisma.notification.deleteMany({
        where: { id, userId }
      });

      // Emite evento para remover da interface em tempo real
      try {
        const io = getIO();
        io.to(userId).emit('notification_removed', { id });
      } catch (socketError) {}

      return res.json({ success: true, count: deleted.count });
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

      // Apaga todas as notificações do usuário quando clica em 'Marcar todas como lidas'
      const deleted = await prisma.notification.deleteMany({
        where: { userId }
      });

      try {
        const io = getIO();
        io.to(userId).emit('all_notifications_removed');
      } catch (socketError) {}

      return res.json({ success: true, updatedCount: deleted.count });
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: 'Erro ao atualizar notificações' });
    }
  }

  // Agrupamento inteligente de notificações de mensagens por remetente
  static async createOrUpdateMessageNotification({
    receiverId,
    senderId,
    senderName,
    lastMessageContent
  }: {
    receiverId: string;
    senderId: string;
    senderName: string;
    lastMessageContent?: string;
  }) {
    try {
      // Contagem de mensagens não lidas deste remetente
      const unreadCount = await prisma.message.count({
        where: { senderId, receiverId, read: false }
      });

      const displayCount = Math.max(1, unreadCount);
      const title = displayCount > 1 
        ? `💬 ${displayCount} Novos Recados de ${senderName}` 
        : `💬 Recado de ${senderName}`;
      const content = lastMessageContent || (
        displayCount > 1 
          ? `Você tem ${displayCount} novos recados de ${senderName}.` 
          : `Você recebeu um recado de ${senderName}.`
      );

      // Verifica se já existe uma notificação não lida para este remetente
      const existing = await prisma.notification.findFirst({
        where: { userId: receiverId, type: 'MESSAGE', entityId: senderId }
      });

      let notification;
      if (existing) {
        // Atualiza a existente no topo
        notification = await prisma.notification.update({
          where: { id: existing.id },
          data: {
            title,
            content,
            createdAt: new Date()
          }
        });
      } else {
        // Cria a notificação agrupada
        notification = await prisma.notification.create({
          data: {
            userId: receiverId,
            title,
            content,
            type: 'MESSAGE',
            link: '/recados',
            entityId: senderId
          }
        });
      }

      // Emite via Socket.io
      try {
        const io = getIO();
        io.to(receiverId).emit('new_notification', notification);
      } catch (socketError) {
        console.error('Socket emission failed:', socketError);
      }

      return notification;
    } catch (error) {
      console.error('Failed to create/update message notification:', error);
      return null;
    }
  }

  // Apaga notificações por entidade quando o usuário faz a ação manualmente
  static async deleteNotificationsByEntity({
    userId,
    type,
    entityId
  }: {
    userId: string;
    type?: any;
    entityId: string;
  }) {
    try {
      const where: any = { userId, entityId };
      if (type) where.type = type;
      const deleted = await prisma.notification.deleteMany({ where });

      if (deleted.count > 0) {
        try {
          const io = getIO();
          io.to(userId).emit('notifications_cleared_by_entity', { type, entityId });
        } catch (socketError) {}
      }
      return deleted.count;
    } catch (error) {
      console.error('Failed to delete notifications by entity:', error);
      return 0;
    }
  }

  // Apaga notificações para uma lista de entidades
  static async deleteNotificationsByEntityList({
    userId,
    entityIds
  }: {
    userId: string;
    entityIds: string[];
  }) {
    try {
      if (!entityIds || entityIds.length === 0) return 0;
      const deleted = await prisma.notification.deleteMany({
        where: { userId, entityId: { in: entityIds } }
      });

      if (deleted.count > 0) {
        try {
          const io = getIO();
          io.to(userId).emit('notifications_cleared_by_entities', { entityIds });
        } catch (socketError) {}
      }
      return deleted.count;
    } catch (error) {
      console.error('Failed to delete notifications by entity list:', error);
      return 0;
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
        if (existing) {
          // Atualiza para o topo
          const updated = await prisma.notification.update({
            where: { id: existing.id },
            data: { title, content, createdAt: new Date() }
          });
          try {
            const io = getIO();
            io.to(userId).emit('new_notification', updated);
          } catch (e) {}
          return updated;
        }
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
