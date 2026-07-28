import { Router } from 'express';
import { MessageController } from '../controllers/MessageController';
import { requireAuth } from '../middlewares/authMiddleware';
import { upload } from '../middlewares/uploadMiddleware';

const router = Router();
const messageController = new MessageController();

router.use(requireAuth);

router.get('/', messageController.getMessages);
router.post('/', upload.array('files'), messageController.sendMessage);
router.patch('/:id/pin', messageController.pinMessage);

export default router;
