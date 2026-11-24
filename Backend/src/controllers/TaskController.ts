import { Request, Response } from 'express';
import { prisma } from '../server';
import { AuthRequest } from '../middlewares/authMiddleware';
import fs from 'fs';
import path from 'path';
import { getIO } from '../lib/socket';
import { NotificationController } from './NotificationController';

// Helper to delete physical files when a request is fully completed
const deletePhysicalAttachments = async (requestId: string) => {
  try {
    const attachments = await prisma.taskAttachment.findMany({ where: { requestId } });
    for (const file of attachments) {
      const filePath = path.join(__dirname, '../../', file.fileUrl);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
  } catch (error) {
    console.error('Falha ao apagar arquivos físicos no encerramento:', error);
  }
};

const validateTaskAssignees = async (assigneeIds: string[]): Promise<boolean> => {
  if (assigneeIds.length === 0) return false;
  const uniqueIds = Array.from(new Set(assigneeIds));
  const users = await prisma.user.findMany({
    where: { id: { in: uniqueIds } },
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

  if (users.length !== uniqueIds.length) return false;

  return users.every(
    (u) =>
      u.status === 'ACTIVE' &&
      (Boolean(u.profile?.isSystemAdmin) ||
        Boolean((u.profile?.permissions as any)?.tasks?.includes('view')))
  );
};

// Puxa as tarefas do Kanban do técnico logado
export const getBoardTasks = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    
    const oneDayAgo = new Date();
    oneDayAgo.setDate(oneDayAgo.getDate() - 1);

    const tasks = await prisma.task.findMany({
      where: { 
        assigneeId: userId,
        status: { not: 'ARCHIVED' }
      },
      include: {
        request: {
          include: {
            requester: { select: { id: true, name: true, role: true, avatar: true } },
            attachments: true,
            priority: true
          }
        },
        assignee: { select: { id: true, name: true, role: true, avatar: true } },
      },
      orderBy: { request: { requestedAt: 'desc' } }
    });
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao buscar tarefas do Kanban.' });
  }
};

// Contagem de tarefas ativas/pendentes atribuídas ao usuário logado
export const getMyTasksCount = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Não autorizado' });

    const count = await prisma.task.count({
      where: {
        assigneeId: userId,
        status: { notIn: ['DONE', 'ARCHIVED'] }
      }
    });

    const awaitingApprovalCount = await prisma.task.count({
      where: {
        request: { requesterId: userId },
        status: 'AWAITING_CONFIRMATION'
      }
    });

    return res.json({ count, awaitingApprovalCount });
  } catch (error) {
    console.error('Error fetching my tasks count:', error);
    return res.status(500).json({ error: 'Erro ao buscar contagem de tarefas.' });
  }
};

// Puxa as Demandas que o usuário logado solicitou (Aba "Minhas Solicitações")
export const getRequestedTasks = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    const requests = await prisma.taskRequest.findMany({
      where: { requesterId: userId },
      include: {
        requester: { select: { id: true, name: true, role: true, avatar: true } },
        priority: true,
        tasks: {
          include: {
            assignee: { select: { id: true, name: true, role: true, avatar: true } }
          }
        },
        attachments: true
      },
      orderBy: { requestedAt: 'desc' }
    });
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao buscar tarefas solicitadas.' });
  }
};

// Criar nova Demanda Pai-Filho
export const createTask = async (req: AuthRequest, res: Response) => {
  try {
    const requesterId = req.user?.userId;
    if (!requesterId) return res.status(401).json({ error: 'Não autorizado.' });

    const { title, description, priority, assigneeIds } = req.body;
    let files = req.files as Express.Multer.File[];

    if (!assigneeIds || (Array.isArray(assigneeIds) && assigneeIds.length === 0)) {
      return res.status(400).json({ error: 'É necessário pelo menos um destinatário.' });
    }

    const arrAssigneeIds = Array.from(
      new Set((Array.isArray(assigneeIds) ? assigneeIds : [assigneeIds]).map(String).filter(Boolean))
    );

    const assigneesValid = await validateTaskAssignees(arrAssigneeIds);
    if (!assigneesValid) {
      return res.status(400).json({
        error: 'Um ou mais destinatários não existem, estão inativos ou não possuem acesso ao módulo de Tarefas.',
      });
    }

    const taskRequest = await prisma.taskRequest.create({
      data: {
        title,
        description,
        priorityId: priority,
        requesterId,
        tasks: {
          create: arrAssigneeIds.map((id: string) => ({
            assigneeId: id
          }))
        },
        attachments: {
          create: files?.map(file => ({
            fileName: file.originalname,
            fileUrl: `/uploads/${file.filename}`
          })) || []
        }
      },
      include: { tasks: true, attachments: true }
    });

    try {
      const io = getIO();
      io.to('perm:tasks').emit('taskCreated', taskRequest);
    } catch (socketError) {
      console.error('Socket emission failed:', socketError);
    }

    // Notify the assigned users
    for (const t of taskRequest.tasks) {
      if (t.assigneeId !== requesterId) {
        await NotificationController.createNotification({
          userId: t.assigneeId,
          title: 'Nova Tarefa Atribuída',
          content: `Você foi designado para a tarefa: ${title}.`,
          type: 'WARNING',
          link: '/tarefas',
          entityId: t.id
        });
      }
    }

    return res.status(201).json(taskRequest);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erro ao criar demanda.' });
  }
};

// Atualiza o status da Tarefa Filha (Mover no Kanban)
export const updateTaskStatus = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id;
    const { status } = req.body;
    const userId = req.user?.userId;

    const task = await prisma.task.findUnique({ where: { id: id as string }, include: { request: true } });
    if (!task) return res.status(404).json({ error: 'Tarefa não encontrada.' });

    if (task.assigneeId !== userId && task.request.requesterId !== userId) {
      return res.status(403).json({ error: 'Sem permissão para alterar esta tarefa.' });
    }

    const updatedTask = await prisma.task.update({
      where: { id: id as string },
      data: { status, statusUpdatedAt: new Date() },
      include: {
        request: { select: { title: true, requesterId: true } }
      }
    });

    if (status === 'AWAITING_CONFIRMATION') {
      await NotificationController.createNotification({
        userId: updatedTask.request.requesterId,
        title: 'Tarefa Aguardando Confirmação',
        content: `A tarefa "${updatedTask.request.title}" foi marcada para validação.`,
        type: 'INFO',
        link: '/tarefas',
        entityId: updatedTask.id + '_awaiting'
      });
    }

    try {
      const io = getIO();
      io.to('perm:tasks').emit('taskUpdated', updatedTask);
    } catch (socketError) {}

    res.json(updatedTask);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao atualizar status.' });
  }
};

// Solicitante confirma UMA Tarefa Filha
export const confirmTask = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id;
    const userId = req.user?.userId;

    const task = await prisma.task.findUnique({ where: { id: id as string }, include: { request: true } });
    if (!task) return res.status(404).json({ error: 'Tarefa não encontrada.' });

    if (task.request.requesterId !== userId) {
      return res.status(403).json({ error: 'Apenas o solicitante pode confirmar a conclusão.' });
    }

    if (task.status !== 'AWAITING_CONFIRMATION') {
      return res.status(400).json({ error: 'A tarefa não está aguardando confirmação.' });
    }

    const updatedTask = await prisma.task.update({
      where: { id: id as string },
      data: {
        status: 'DONE',
        statusUpdatedAt: new Date(),
        completedAt: new Date()
      }
    });

    await NotificationController.createNotification({
      userId: task.assigneeId,
      title: 'Tarefa Concluída',
      content: `A tarefa "${task.request.title}" foi validada pelo solicitante e finalizada.`,
      type: 'SUCCESS',
      link: '/tarefas',
      entityId: task.id + '_done'
    });

    // Limpa a notificação de confirmação do solicitante do sininho
    await NotificationController.deleteNotificationsByEntity({
      userId: userId!,
      entityId: `${task.id}_awaiting`
    });

    // Check se todas as filhas estão completas para marcar o pai
    const allTasks = await prisma.task.findMany({ where: { requestId: task.requestId } });
    const allCompleted = allTasks.every(t => t.status === 'DONE' || t.status === 'ARCHIVED');
    
    if (allCompleted) {
      await prisma.task.updateMany({
        where: { requestId: task.requestId },
        data: { status: 'ARCHIVED' }
      });
      
      await prisma.taskRequest.update({
        where: { id: task.requestId },
        data: { groupCompletedAt: new Date() }
      });
      // Delete physical files
      await deletePhysicalAttachments(task.requestId);
    }

    try {
      const io = getIO();
      io.to('perm:tasks').emit('taskUpdated', updatedTask);
    } catch (socketError) {}

    res.json(updatedTask);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao confirmar tarefa.' });
  }
};

// Confirma todas as tarefas filhas de uma Request que estão AWAITING_CONFIRMATION
export const confirmRequestAll = async (req: AuthRequest, res: Response) => {
  try {
    const requestId = req.params.id as string;
    const userId = req.user?.userId;

    const request = await prisma.taskRequest.findUnique({ where: { id: requestId }, include: { tasks: true } });
    if (!request) return res.status(404).json({ error: 'Demanda não encontrada.' });

    if (request.requesterId !== userId) {
      return res.status(403).json({ error: 'Apenas o solicitante pode confirmar a conclusão.' });
    }

    // Atualiza todas que estao AWAITING_CONFIRMATION
    await prisma.task.updateMany({
      where: { 
        requestId, 
        status: { in: ['AWAITING_CONFIRMATION'] }
      },
      data: {
        status: 'DONE',
        statusUpdatedAt: new Date(),
        completedAt: new Date()
      }
    });

    // Limpa as notificações de confirmação de todas as tarefas da demanda
    const awaitingNotificationIds = request.tasks.map(t => `${t.id}_awaiting`);
    await NotificationController.deleteNotificationsByEntityList({
      userId: userId!,
      entityIds: awaitingNotificationIds
    });

    // Verifica se completou tudo
    const allTasks = await prisma.task.findMany({ where: { requestId } });
    const allCompleted = allTasks.every(t => t.status === 'DONE' || t.status === 'ARCHIVED');
    
    if (allCompleted) {
      await prisma.task.updateMany({
        where: { requestId: requestId },
        data: { status: 'ARCHIVED' }
      });
      
      await prisma.taskRequest.update({
        where: { id: requestId },
        data: { groupCompletedAt: new Date() }
      });
      // Delete physical files
      await deletePhysicalAttachments(requestId);
    }

    try {
      const io = getIO();
      io.to('perm:tasks').emit('taskUpdated', { requestId });
    } catch (socketError) {}

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao confirmar demandas.' });
  }
};

// Puxa o histórico de tarefas concluídas do técnico
export const getHistoryTasks = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    const tasks = await prisma.task.findMany({
      where: { 
        assigneeId: userId,
        status: 'ARCHIVED'
      },
      include: {
        request: {
          include: {
            requester: { select: { id: true, name: true, role: true, avatar: true } },
            attachments: true,
            priority: true
          }
        },
        assignee: { select: { id: true, name: true, role: true, avatar: true } },
      },
      orderBy: { completedAt: 'desc' }
    });
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao buscar histórico de tarefas.' });
  }
};

// Edita a Demanda (Request Pai)
export const editTask = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id;
    const userId = req.user?.userId;
    const { title, description, priority, assigneeIds, retainedAttachmentIds } = req.body;
    let files = req.files as Express.Multer.File[];

    const request = await prisma.taskRequest.findUnique({ 
      where: { id: id as string },
      include: { tasks: true, attachments: true } 
    });
    if (!request) return res.status(404).json({ error: 'Demanda não encontrada.' });
    if (request.requesterId !== userId) {
      return res.status(403).json({ error: 'Apenas o solicitante pode editar esta demanda.' });
    }

    let newAssignees: string[] = [];
    if (assigneeIds !== undefined) {
      newAssignees = Array.from(
        new Set((Array.isArray(assigneeIds) ? assigneeIds : [assigneeIds]).map(String).filter(Boolean))
      );
      const assigneesValid = await validateTaskAssignees(newAssignees);
      if (!assigneesValid) {
        return res.status(400).json({
          error: 'Um ou mais destinatários não existem, estão inativos ou não possuem acesso ao módulo de Tarefas.',
        });
      }
    }

    // 1. Atualizar campos básicos
    await prisma.taskRequest.update({
      where: { id: id as string },
      data: { title, description, priorityId: priority, editedAt: new Date() },
    });

    // 2. Gerenciar Responsáveis (Assignees)
    if (assigneeIds !== undefined) {
      const currentAssignees = request.tasks.map(t => t.assigneeId);
      
      const toRemove = currentAssignees.filter(id => !newAssignees.includes(id));
      const toAdd = newAssignees.filter(id => !currentAssignees.includes(id));

      if (toRemove.length > 0) {
        await prisma.task.deleteMany({
          where: { requestId: id as string, assigneeId: { in: toRemove } }
        });
      }
      if (toAdd.length > 0) {
        await prisma.task.createMany({
          data: toAdd.map((assigneeId: string) => ({
            requestId: id as string,
            assigneeId
          }))
        });
      }
    }

    // 3. Gerenciar Anexos
    let retainedList: string[] = [];
    if (retainedAttachmentIds) {
      retainedList = Array.isArray(retainedAttachmentIds) ? retainedAttachmentIds : [retainedAttachmentIds];
    }
    const toDeleteFiles = request.attachments.filter((att: any) => !retainedList.includes(att.id));

    // Apagar arquivos do disco e do banco
    for (const file of toDeleteFiles) {
      try {
        const filePath = path.join(__dirname, '../../', file.fileUrl);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      } catch (err) {
        console.error('Falha ao apagar arquivo físico:', err);
      }
    }

    if (toDeleteFiles.length > 0) {
      await prisma.taskAttachment.deleteMany({
        where: { id: { in: toDeleteFiles.map((f: any) => f.id) } }
      });
    }

    // Adicionar os novos
    if (files && files.length > 0) {
      await prisma.taskAttachment.createMany({
        data: files.map((file: any) => ({
          requestId: id as string,
          fileName: file.originalname,
          fileUrl: `/uploads/${file.filename}`
        }))
      });
    }

    // 4. Recalcular o status global do grupo
    const remainingTasks = await prisma.task.findMany({ where: { requestId: id as string } });
    const allCompleted = remainingTasks.length > 0 && remainingTasks.every(t => t.status === 'DONE' || t.status === 'ARCHIVED');
    
    if (allCompleted) {
      await prisma.task.updateMany({
        where: { requestId: id as string },
        data: { status: 'ARCHIVED' }
      });
      await prisma.taskRequest.update({
        where: { id: id as string },
        data: { groupCompletedAt: new Date() }
      });
      // Delete physical files
      await deletePhysicalAttachments(id as string);
    } else {
      await prisma.taskRequest.update({
        where: { id: id as string },
        data: { groupCompletedAt: null }
      });
      await prisma.task.updateMany({
        where: { requestId: id as string, status: 'ARCHIVED' },
        data: { status: 'DONE' }
      });
    }

    try {
      const io = getIO();
      io.to('perm:tasks').emit('taskUpdated', { requestId: id });
    } catch (socketError) {}

    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erro ao editar demanda.' });
  }
};

// Apaga a Demanda e filhos (Cascade)
export const deleteTask = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id;
    const userId = req.user?.userId;

    const request = await prisma.taskRequest.findUnique({ 
      where: { id: id as string },
      include: { attachments: true }
    });
    
    if (!request) return res.status(404).json({ error: 'Demanda não encontrada.' });
    if (request.requesterId !== userId) {
      return res.status(403).json({ error: 'Apenas o solicitante pode apagar esta demanda.' });
    }

    // Apagar arquivos físicos
    for (const file of request.attachments) {
      try {
        const filePath = path.join(__dirname, '../../', file.fileUrl);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      } catch (err) {
        console.error('Falha ao apagar arquivo físico:', err);
      }
    }

    await prisma.taskRequest.delete({ where: { id: id as string } });

    try {
      const io = getIO();
      io.to('perm:tasks').emit('taskUpdated', { requestId: id, deleted: true });
    } catch (socketError) {}

    res.status(204).send();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erro ao apagar demanda.' });
  }
};
