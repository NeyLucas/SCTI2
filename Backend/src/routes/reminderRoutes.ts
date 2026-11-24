import { Router } from 'express';
import { ReminderController } from '../controllers/ReminderController';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';

const router = Router();
const reminderController = new ReminderController();

router.use(requireAuth);
router.use(requirePermission('reminders', 'view'));

router.get('/', reminderController.getReminders);
router.post('/', reminderController.createReminder);
router.put('/:id', reminderController.updateReminder);
router.delete('/:id', reminderController.deleteReminder);

export default router;
