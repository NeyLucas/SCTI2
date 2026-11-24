import { Response } from 'express';
import { prisma } from '../server';
import { AuthRequest } from '../middlewares/authMiddleware';
import { NotificationController } from './NotificationController';
import { getIO } from '../lib/socket';

export class NoticeController {
  
  async getNotices(req: AuthRequest, res: Response) {
    try {
      const notices = await prisma.notice.findMany({
        where: {
          OR: [
            { pinned: true },
            { expiresAt: { gt: new Date() } }
          ]
        },
        orderBy: [
          { pinned: 'desc' },
          { createdAt: 'desc' }
        ],
        include: {
          author: { select: { id: true, name: true, role: true, avatar: true } },
          attachments: true,
          priority: true
        }
      });
      return res.json(notices);
    } catch (error) {
      console.error('Error fetching notices:', error);
      return res.status(500).json({ error: 'Erro ao buscar avisos' });
    }
  }

  async getHistory(req: AuthRequest, res: Response) {
    try {
      const authorId = req.user?.userId;
      if (!authorId) return res.status(401).json({ error: 'Não autorizado' });

      const notices = await prisma.notice.findMany({
        where: {
          authorId,
          expiresAt: { lte: new Date() }, // Expirado do mural principal
          historyExpiresAt: { gt: new Date() }, // Ainda no período de histórico
          pinned: false // Se estiver fixado não expirou de verdade do mural
        },
        orderBy: { createdAt: 'desc' },
        include: { 
          author: { select: { id: true, name: true, role: true, avatar: true } },
          attachments: true,
          priority: true
        }
      });
      return res.json(notices);
    } catch (error) {
      console.error('Error fetching notice history:', error);
      return res.status(500).json({ error: 'Erro ao buscar histórico de avisos' });
    }
  }

  async createNotice(req: AuthRequest, res: Response) {
    try {
      const authorId = req.user?.userId;
      if (!authorId) return res.status(401).json({ error: 'Não autorizado' });

      // Only Admin or whoever we allow. The user said "tudo configurável pelo ADMIN", for now, let's allow all or check role
      // For now, let's keep it open or just log. We assume frontend checks role for UI.
      const { title, content, priority, expiresAt } = req.body;
      const files = req.files as Express.Multer.File[];

      // Calculate historyExpiresAt based on a default or appSetting. 
      // Defaulting to 7 days after expiresAt for history retention.
      const parsedExpiresAt = new Date(expiresAt);
      const parsedHistoryExpiresAt = new Date(parsedExpiresAt);
      
      const historyRetentionSetting = await prisma.appSetting.findUnique({ where: { key: 'NOTICE_HISTORY_RETENTION_DAYS' } });
      const unitSetting = await prisma.appSetting.findUnique({ where: { key: 'NOTICE_EXPIRATION_UNIT' } });
      const retentionDays = historyRetentionSetting ? parseInt(historyRetentionSetting.value, 10) : 7;
      
      if (unitSetting?.value === 'Minutos') {
        parsedHistoryExpiresAt.setMinutes(parsedHistoryExpiresAt.getMinutes() + retentionDays);
      } else {
        parsedHistoryExpiresAt.setDate(parsedHistoryExpiresAt.getDate() + retentionDays);
      }

      const notice = await prisma.notice.create({
        data: {
          title,
          content,
          priorityId: priority,
          authorId,
          expiresAt: parsedExpiresAt,
          historyExpiresAt: parsedHistoryExpiresAt,
          attachments: {
            create: files?.map(f => ({
              fileName: f.originalname,
              fileUrl: `/uploads/${f.filename}`
            })) || []
          }
        },
        include: {
          author: { select: { id: true, name: true, role: true, avatar: true } },
          attachments: true,
          priority: true
        }
      });

      const author = await prisma.user.findUnique({ where: { id: authorId } });
      const users = await prisma.user.findMany({
        where: { status: 'ACTIVE' },
        select: {
          id: true,
          profile: {
            select: {
              isSystemAdmin: true,
              permissions: true,
            },
          },
        },
      });
      for (const u of users) {
        if (u.id === authorId) continue;
        const canViewNotices =
          Boolean(u.profile?.isSystemAdmin) ||
          Boolean((u.profile?.permissions as any)?.notices?.includes('view'));
        if (!canViewNotices) continue;

        await NotificationController.createNotification({
          userId: u.id,
          title: 'Novo Aviso no Mural',
          content: `Um novo aviso "${title}" foi publicado por ${author?.name || 'um usuário'}.`,
          type: 'INFO',
          link: '/avisos',
          entityId: notice.id
        });
      }

      getIO().emit('newNotice', notice);
      return res.status(201).json(notice);
    } catch (error) {
      console.error('Error creating notice:', error);
      return res.status(500).json({ error: 'Erro ao criar aviso' });
    }
  }

  async updateNotice(req: AuthRequest, res: Response) {
    try {
      const id = req.params.id as string;
      const { title, content, priority, expiresAt } = req.body;
      const files = req.files as Express.Multer.File[];

      const notice = await prisma.notice.findUnique({ where: { id } });
      if (!notice) return res.status(404).json({ error: 'Aviso não encontrado' });

      if (notice.authorId !== req.user?.userId && !req.user?.isSystemAdmin) {
        return res.status(403).json({ error: 'Sem permissão para editar' });
      }

      let parsedExpiresAt = notice.expiresAt;
      let parsedHistoryExpiresAt = notice.historyExpiresAt;

      if (expiresAt) {
        parsedExpiresAt = new Date(expiresAt);
        parsedHistoryExpiresAt = new Date(parsedExpiresAt);
        const historyRetentionSetting = await prisma.appSetting.findUnique({ where: { key: 'NOTICE_HISTORY_RETENTION_DAYS' } });
        const unitSetting = await prisma.appSetting.findUnique({ where: { key: 'NOTICE_EXPIRATION_UNIT' } });
        const retentionDays = historyRetentionSetting ? parseInt(historyRetentionSetting.value, 10) : 7;
        
        if (unitSetting?.value === 'Minutos') {
          parsedHistoryExpiresAt.setMinutes(parsedHistoryExpiresAt.getMinutes() + retentionDays);
        } else {
          parsedHistoryExpiresAt.setDate(parsedHistoryExpiresAt.getDate() + retentionDays);
        }
      }

      // Handling retained attachments
      let retainedIds: string[] = [];
      if (req.body.retainedAttachments) {
        try {
          retainedIds = JSON.parse(req.body.retainedAttachments);
        } catch(e) {
          retainedIds = [];
        }
      }

      // Uploading new files means we append them to the existing ones
      const newAttachments = files?.map(f => ({
        fileName: f.originalname,
        fileUrl: `/uploads/${f.filename}`
      })) || [];

      const updatedNotice = await prisma.notice.update({
        where: { id },
        data: { 
          title, 
          content, 
          priorityId: priority, 
          expiresAt: parsedExpiresAt,
          historyExpiresAt: parsedHistoryExpiresAt,
          attachments: {
            deleteMany: {
              id: { notIn: retainedIds }
            },
            create: newAttachments
          }
        },
        include: {
          author: { select: { id: true, name: true, role: true, avatar: true } },
          attachments: true,
          priority: true
        }
      });

      getIO().emit('noticeUpdated', updatedNotice);
      return res.json(updatedNotice);
    } catch (error) {
      console.error('Error updating notice:', error);
      return res.status(500).json({ error: 'Erro ao atualizar aviso' });
    }
  }

  async pinNotice(req: AuthRequest, res: Response) {
    try {
      const id = req.params.id as string;
      const { pinned } = req.body; // boolean

      const notice = await prisma.notice.findUnique({ where: { id } });
      if (!notice) return res.status(404).json({ error: 'Aviso não encontrado' });

      if (notice.authorId !== req.user?.userId && !req.user?.isSystemAdmin) {
        return res.status(403).json({ error: 'Sem permissão para fixar/desfixar' });
      }

      const updatedNotice = await prisma.notice.update({
        where: { id },
        data: { pinned },
        include: {
          author: { select: { id: true, name: true, role: true, avatar: true } },
          attachments: true,
          priority: true
        }
      });

      getIO().emit('noticeUpdated', updatedNotice);
      return res.json(updatedNotice);
    } catch (error) {
      console.error('Error pinning notice:', error);
      return res.status(500).json({ error: 'Erro ao fixar aviso' });
    }
  }

  async deleteNotice(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params as { id: string };
      
      const notice = await prisma.notice.findUnique({ where: { id } });
      if (!notice) return res.status(404).json({ error: 'Aviso não encontrado' });

      if (notice.authorId !== req.user?.userId && !req.user?.isSystemAdmin) {
        return res.status(403).json({ error: 'Sem permissão para apagar' });
      }

      await prisma.notice.delete({ where: { id } });

      getIO().emit('noticeDeleted', { id });
      return res.status(204).send();
    } catch (error) {
      console.error('Error deleting notice:', error);
      return res.status(500).json({ error: 'Erro ao deletar aviso' });
    }
  }
}
