import { Response } from 'express';
import { prisma } from '../server';
import { AuthRequest } from '../middlewares/authMiddleware';
import { getIO } from '../lib/socket';

export class NoticeController {
  async getNotices(req: AuthRequest, res: Response) {
    try {
      const activeOnly = req.query.active === 'true';

      const where = activeOnly ? { active: true } : {};

      const notices = await prisma.notice.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        include: {
          author: { select: { id: true, name: true, role: true } }
        }
      });

      return res.json(notices);
    } catch (error) {
      console.error('Error fetching notices:', error);
      return res.status(500).json({ error: 'Erro ao buscar avisos' });
    }
  }

  async createNotice(req: AuthRequest, res: Response) {
    try {
      const authorId = req.user?.userId;
      const { title, content, priority, active } = req.body;

      if (!authorId) return res.status(401).json({ error: 'Não autorizado' });

      // Only admins/supervisors might be able to create, but we'll let anyone for now or check role
      if (req.user?.role !== 'ADMIN' && req.user?.role !== 'SUPERVISOR') {
         // return res.status(403).json({ error: 'Sem permissão' });
      }

      const notice = await prisma.notice.create({
        data: {
          title,
          content,
          priority: priority || 'MEDIUM',
          active: active !== undefined ? active : true,
          authorId
        },
        include: {
          author: { select: { id: true, name: true, role: true } }
        }
      });

      // Broadcast new notice to everyone
      const io = getIO();
      io.emit('newNotice', notice);

      return res.status(201).json(notice);
    } catch (error) {
      console.error('Error creating notice:', error);
      return res.status(500).json({ error: 'Erro ao criar aviso' });
    }
  }

  async updateNotice(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params as { id: string };
      const { title, content, priority, active } = req.body;

      const notice = await prisma.notice.update({
        where: { id },
        data: { title, content, priority, active },
        include: {
          author: { select: { id: true, name: true, role: true } }
        }
      });

      const io = getIO();
      io.emit('noticeUpdated', notice);

      return res.json(notice);
    } catch (error) {
      console.error('Error updating notice:', error);
      return res.status(500).json({ error: 'Erro ao atualizar aviso' });
    }
  }
}
