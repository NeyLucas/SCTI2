import { Router } from 'express';
import { getReminders, createReminder, deleteReminder } from '../controllers/ReminderController';
import { requireAuth } from '../middlewares/authMiddleware';

const reminderRoutes = Router();

reminderRoutes.use(requireAuth);

reminderRoutes.get('/', getReminders);
reminderRoutes.post('/', createReminder);
reminderRoutes.delete('/:id', deleteReminder);

export default reminderRoutes;
