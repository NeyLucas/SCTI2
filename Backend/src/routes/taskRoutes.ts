import { Router } from 'express';
import { getBoardTasks, getRequestedTasks, createTask, updateTaskStatus, confirmTask, getHistoryTasks, editTask, deleteTask, confirmRequestAll } from '../controllers/TaskController';
import { requireAuth } from '../middlewares/authMiddleware';
import { upload } from '../middlewares/uploadMiddleware';

const taskRoutes = Router();

// Todas as rotas de tarefas exigem autenticação
taskRoutes.use(requireAuth);

taskRoutes.get('/board', getBoardTasks);
taskRoutes.get('/requested', getRequestedTasks);
taskRoutes.get('/history', getHistoryTasks);
taskRoutes.post('/', upload.array('files'), createTask);
taskRoutes.patch('/:id/status', updateTaskStatus);
taskRoutes.patch('/request/:id/confirm', confirmRequestAll);
taskRoutes.patch('/:id/confirm', confirmTask);
taskRoutes.put('/:id', upload.array('files'), editTask);
taskRoutes.delete('/:id', deleteTask);

export default taskRoutes;
