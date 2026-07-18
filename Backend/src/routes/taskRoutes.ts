import { Router } from 'express';
import { getBoardTasks, getRequestedTasks, createTask, updateTaskStatus, confirmTask } from '../controllers/TaskController';
import { requireAuth } from '../middlewares/authMiddleware';
import { upload } from '../middlewares/uploadMiddleware';

const taskRoutes = Router();

// Todas as rotas de tarefas exigem autenticação
taskRoutes.use(requireAuth);

taskRoutes.get('/board', getBoardTasks);
taskRoutes.get('/requested', getRequestedTasks);
taskRoutes.post('/', upload.array('files'), createTask);
taskRoutes.patch('/:id/status', updateTaskStatus);
taskRoutes.patch('/:id/confirm', confirmTask);

export default taskRoutes;
