import { Request, Response } from 'express';
import { prisma } from '../server';
import { AuthRequest } from '../middlewares/authMiddleware';

// Puxa as tarefas atribuídas ao usuário logado (Kanban)
export const getBoardTasks = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    const tasks = await prisma.task.findMany({
      where: { assigneeId: userId },
      include: {
        requester: { select: { id: true, name: true, role: true } },
        assignee: { select: { id: true, name: true } },
        attachments: true
      },
      orderBy: { priority: 'desc' }
    });
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao buscar tarefas do Kanban.' });
  }
};

// Puxa as tarefas que o usuário logado solicitou (Aba "Minhas Solicitações")
export const getRequestedTasks = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    const tasks = await prisma.task.findMany({
      where: { requesterId: userId },
      include: {
        requester: { select: { id: true, name: true } },
        assignee: { select: { id: true, name: true, role: true } },
        attachments: true
      },
      orderBy: { requestedAt: 'desc' }
    });
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao buscar tarefas solicitadas.' });
  }
};

// Criar nova tarefa (com suporte a array de assignees para clonagem)
export const createTask = async (req: AuthRequest, res: Response) => {
  try {
    const requesterId = req.user?.userId;
    if (!requesterId) return res.status(401).json({ error: 'Não autorizado.' });

    const { title, description, priority, assigneeIds } = req.body;
    let files = req.files as Express.Multer.File[];

    if (!Array.isArray(assigneeIds) || assigneeIds.length === 0) {
      return res.status(400).json({ error: 'É necessário pelo menos um destinatário.' });
    }

    // Criar uma tarefa para cada assignee (Clonagem)
    const createdTasks = await Promise.all(
      assigneeIds.map(async (assigneeId: string) => {
        const task = await prisma.task.create({
          data: {
            title,
            description,
            priority,
            requesterId,
            assigneeId,
          }
        });

        // Anexar arquivos (se houver)
        if (files && files.length > 0) {
          await Promise.all(
            files.map(file => prisma.taskAttachment.create({
              data: {
                taskId: task.id,
                fileName: file.originalname,
                fileUrl: `/uploads/${file.filename}`
              }
            }))
          );
        }
        return task;
      })
    );

    res.status(201).json(createdTasks);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erro ao criar tarefa(s).' });
  }
};

// Atualiza o status da tarefa (Mover no Kanban)
export const updateTaskStatus = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id;
    const { status } = req.body;
    const userId = req.user?.userId;

    const task = await prisma.task.findUnique({ where: { id: id as string } });
    if (!task) return res.status(404).json({ error: 'Tarefa não encontrada.' });

    // Apenas o assignee ou requester pode alterar
    if (task.assigneeId !== userId && task.requesterId !== userId) {
      return res.status(403).json({ error: 'Sem permissão para alterar esta tarefa.' });
    }

    const updateData: any = { status };
    if (status === 'IN_PROGRESS' && task.status === 'TODO') {
      updateData.startedAt = new Date();
    }

    const updatedTask = await prisma.task.update({
      where: { id: id as string },
      data: updateData
    });

    res.json(updatedTask);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao atualizar status.' });
  }
};

// Solicitante confirma a conclusão
export const confirmTask = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id;
    const userId = req.user?.userId;

    const task = await prisma.task.findUnique({ where: { id: id as string } });
    if (!task) return res.status(404).json({ error: 'Tarefa não encontrada.' });

    if (task.requesterId !== userId) {
      return res.status(403).json({ error: 'Apenas o solicitante pode confirmar a conclusão.' });
    }

    if (task.status !== 'AWAITING_CONFIRMATION') {
      return res.status(400).json({ error: 'A tarefa não está aguardando confirmação.' });
    }

    const updatedTask = await prisma.task.update({
      where: { id: id as string },
      data: {
        status: 'ARCHIVED',
        completedAt: new Date()
      }
    });

    res.json(updatedTask);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao confirmar tarefa.' });
  }
};
