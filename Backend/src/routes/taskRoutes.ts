import { Router } from 'express';
import { getBoardTasks, getRequestedTasks, createTask, updateTaskStatus, confirmTask, getHistoryTasks, editTask, deleteTask, confirmRequestAll, getMyTasksCount } from '../controllers/TaskController';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';
import { upload } from '../middlewares/uploadMiddleware';

const taskRoutes = Router();

// Todas as rotas de tarefas exigem autenticação
taskRoutes.use(requireAuth);

taskRoutes.get('/my-count', requirePermission('tasks', 'view'), getMyTasksCount);
taskRoutes.get('/board', requirePermission('tasks', 'view'), getBoardTasks);
taskRoutes.get('/requested', requirePermission('tasks', 'view'), getRequestedTasks);
taskRoutes.get('/history', requirePermission('tasks', 'view'), getHistoryTasks);
taskRoutes.post('/', requirePermission('tasks', 'create'), upload.array('files'), createTask);
taskRoutes.patch('/:id/status', requirePermission('tasks', 'edit'), updateTaskStatus);
taskRoutes.patch('/request/:id/confirm', requirePermission('tasks', 'edit'), confirmRequestAll);
taskRoutes.patch('/:id/confirm', requirePermission('tasks', 'edit'), confirmTask);
taskRoutes.put('/:id', requirePermission('tasks', 'edit'), upload.array('files'), editTask);
taskRoutes.delete('/:id', requirePermission('tasks', 'delete'), deleteTask);

export default taskRoutes;
