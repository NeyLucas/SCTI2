import { Response } from 'express';
import { prisma } from '../server';
import { AuthRequest } from '../middlewares/authMiddleware';
import fs from 'fs';
import path from 'path';
import { getIO } from '../lib/socket';
import { NotificationController } from './NotificationController';

export class MessageController {
  async getMessages(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const otherUserId = req.query.userId as string;

      if (!userId || !otherUserId) {
        return res.status(400).json({ error: 'Parâmetros inválidos' });
      }

      // Threshold for ephemeral messages
      const setting = await prisma.appSetting.findUnique({
        where: { key: 'MESSAGE_RETENTION_HOURS' }
      });
      const retentionHours = setting ? parseInt(setting.value, 10) : 24;
      const expirationThreshold = new Date();
      expirationThreshold.setHours(expirationThreshold.getHours() - retentionHours);

      // Fetch messages between these two users (excluding expired and unpinned)
      const messages = await prisma.message.findMany({
        where: {
          OR: [
            { senderId: userId, receiverId: otherUserId },
            { senderId: otherUserId, receiverId: userId }
          ],
          NOT: {
            createdAt: { lt: expirationThreshold },
            pinnedBySender: false,
            pinnedByReceiver: false
          }
        },
        orderBy: { createdAt: 'asc' },
        include: {
          sender: { select: { id: true, name: true, avatar: true } },
          attachments: true
        }
      });

      // Marcar como lidas as mensagens recebidas de otherUserId
      const unreadCount = await prisma.message.count({
        where: {
          senderId: otherUserId,
          receiverId: userId,
          read: false
        }
      });

      if (unreadCount > 0) {
        await prisma.message.updateMany({
          where: {
            senderId: otherUserId,
            receiverId: userId,
            read: false
          },
          data: { read: true }
        });
      }

      // Limpa automaticamente qualquer notificação deste remetente do sininho ao abrir o chat
      await NotificationController.deleteNotificationsByEntity({
        userId,
        type: 'MESSAGE',
        entityId: otherUserId
      });

      if (unreadCount > 0) {
        try {
          const io = getIO();
          io.to(userId).emit('messagesRead', { otherUserId });
        } catch (socketError) {}
      }

      return res.json(messages);
    } catch (error) {
      console.error('Error fetching messages:', error);
      return res.status(500).json({ error: 'Erro ao buscar mensagens' });
    }
  }

  async sendMessage(req: AuthRequest, res: Response) {
    try {
      const senderId = req.user?.userId;
      const { receiverId, content } = req.body;
      const files = req.files as Express.Multer.File[];

      if (!senderId) return res.status(401).json({ error: 'Não autorizado' });
      if (!receiverId || (!content && (!files || files.length === 0))) return res.status(400).json({ error: 'Dados inválidos' });

      const receiver = await prisma.user.findUnique({
        where: { id: receiverId },
        select: {
          id: true,
          status: true,
          profile: {
            select: {
              isSystemAdmin: true,
              permissions: true,
            },
          },
        },
      });

      const receiverCanUseMessages =
        Boolean(receiver) &&
        receiver?.status === 'ACTIVE' &&
        (Boolean(receiver?.profile?.isSystemAdmin) ||
          Boolean((receiver?.profile?.permissions as any)?.messages?.includes('view')));

      if (!receiverCanUseMessages) {
        return res.status(403).json({ error: 'O destinatário não existe, está inativo ou não possui acesso ao módulo de Recados.' });
      }

      const attachmentsData = files?.map(f => ({
        fileUrl: `/uploads/${f.filename}`,
        fileName: f.originalname
      })) || [];

      const message = await prisma.message.create({
        data: {
          content: content || '',
          senderId,
          receiverId,
          attachments: {
            create: attachmentsData
          }
        },
        include: {
          sender: { select: { id: true, name: true, avatar: true } },
          attachments: true
        }
      });

      // Emit to receiver's socket room
      const io = getIO();
      io.to(receiverId).emit('newMessage', message);
      io.to(senderId).emit('newMessage', message); // send back to sender's other devices

      const sender = await prisma.user.findUnique({ where: { id: senderId } });
      const lastMessageContent = content || (files && files.length > 0 ? '📎 Enviou um anexo' : undefined);
      // Gera ou atualiza a notificação agregada para o destinatário (apenas 1 notificação por remetente)
      await NotificationController.createOrUpdateMessageNotification({
        receiverId,
        senderId,
        senderName: sender?.name || 'um usuário',
        lastMessageContent
      });

      return res.status(201).json(message);
    } catch (error) {
      console.error('Error sending message:', error);
      return res.status(500).json({ error: 'Erro ao enviar mensagem' });
    }
  }

  async pinMessage(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const { id } = req.params as { id: string };

      if (!userId) return res.status(401).json({ error: 'Não autorizado' });

      const message = await prisma.message.findUnique({ where: { id } });
      if (!message) return res.status(404).json({ error: 'Mensagem não encontrada' });

      let dataToUpdate = {};
      let isPinned = false;

      if (message.senderId === userId) {
        dataToUpdate = { pinnedBySender: !message.pinnedBySender };
        isPinned = !message.pinnedBySender;
      } else if (message.receiverId === userId) {
        dataToUpdate = { pinnedByReceiver: !message.pinnedByReceiver };
        isPinned = !message.pinnedByReceiver;
      } else {
        return res.status(403).json({ error: 'Não permitido' });
      }

      const updated = await prisma.message.update({
        where: { id },
        data: dataToUpdate,
        include: {
          sender: { select: { id: true, name: true, avatar: true } },
          attachments: true
        }
      });

      // Notify the user who pinned it (so UI can update)
      const io = getIO();
      io.to(userId).emit('messagePinned', updated);

      return res.json(updated);
    } catch (error) {
      console.error('Error pinning message:', error);
      return res.status(500).json({ error: 'Erro ao fixar mensagem' });
    }
  }

  async getUnreadCount(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) return res.status(401).json({ error: 'Não autorizado' });

      const setting = await prisma.appSetting.findUnique({
        where: { key: 'MESSAGE_RETENTION_HOURS' }
      });
      const retentionHours = setting ? parseInt(setting.value, 10) : 24;
      const expirationThreshold = new Date();
      expirationThreshold.setHours(expirationThreshold.getHours() - retentionHours);

      const unreadMessages = await prisma.message.findMany({
        where: {
          receiverId: userId,
          read: false,
          NOT: {
            createdAt: { lt: expirationThreshold },
            pinnedBySender: false,
            pinnedByReceiver: false
          }
        },
        select: {
          id: true,
          senderId: true
        }
      });

      const bySender: Record<string, number> = {};
      for (const msg of unreadMessages) {
        bySender[msg.senderId] = (bySender[msg.senderId] || 0) + 1;
      }

      return res.json({
        total: unreadMessages.length,
        bySender
      });
    } catch (error) {
      console.error('Error getting unread count:', error);
      return res.status(500).json({ error: 'Erro ao buscar contagem de recados não lidos' });
    }
  }

  async markAsRead(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const senderId = req.params.senderId as string;

      if (!userId || !senderId) {
        return res.status(400).json({ error: 'Parâmetros inválidos' });
      }

      await prisma.message.updateMany({
        where: {
          senderId,
          receiverId: userId,
          read: false
        },
        data: { read: true }
      });

      try {
        const io = getIO();
        io.to(userId).emit('messagesRead', { otherUserId: senderId });
      } catch (socketError) {}

      return res.json({ success: true });
    } catch (error) {
      console.error('Error marking messages as read:', error);
      return res.status(500).json({ error: 'Erro ao marcar recados como lidos' });
    }
  }
}
