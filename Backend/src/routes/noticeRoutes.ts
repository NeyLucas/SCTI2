import { Router } from 'express';
import { NoticeController } from '../controllers/NoticeController';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';
import { upload } from '../middlewares/uploadMiddleware';

const router = Router();
const noticeController = new NoticeController();

router.use(requireAuth);

router.get('/', noticeController.getNotices);
router.get('/history', noticeController.getHistory);
router.post('/', upload.array('files'), noticeController.createNotice);
router.put('/:id', upload.array('files'), noticeController.updateNotice);
router.patch('/:id/pin', noticeController.pinNotice);
router.delete('/:id', noticeController.deleteNotice);

export default router;
