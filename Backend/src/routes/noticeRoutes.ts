import { Router } from 'express';
import { NoticeController } from '../controllers/NoticeController';
import { requireAuth } from '../middlewares/authMiddleware';

const router = Router();
const noticeController = new NoticeController();

router.use(requireAuth);

router.get('/', noticeController.getNotices);
router.post('/', noticeController.createNotice);
router.put('/:id', noticeController.updateNotice);

export default router;
