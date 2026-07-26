import { Router } from 'express';
import { ReminderController } from '../controllers/ReminderController';
import { authMiddleware } from '../middlewares/authMiddleware';

const router = Router();
const reminderController = new ReminderController();

router.use(authMiddleware);

router.get('/', reminderController.getReminders);
router.post('/', reminderController.createReminder);
router.put('/:id', reminderController.updateReminder);
router.delete('/:id', reminderController.deleteReminder);

export default router;
