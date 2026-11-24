import { Router } from 'express';
import { MessageController } from '../controllers/MessageController';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';
import { upload } from '../middlewares/uploadMiddleware';

const router = Router();
const messageController = new MessageController();

router.use(requireAuth);
router.use(requirePermission('messages', 'view'));

router.get('/unread-count', messageController.getUnreadCount);
router.put('/read/:senderId', messageController.markAsRead);
router.get('/', messageController.getMessages);
router.post('/', upload.array('files'), messageController.sendMessage);
router.patch('/:id/pin', messageController.pinMessage);

export default router;
