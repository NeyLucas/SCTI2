import { Router } from 'express';
import { MessageController } from '../controllers/MessageController';
import { requireAuth } from '../middlewares/authMiddleware';

const router = Router();
const messageController = new MessageController();

router.use(requireAuth);

router.get('/', messageController.getMessages);
router.post('/', messageController.sendMessage);
router.patch('/:id/pin', messageController.pinMessage);

export default router;
