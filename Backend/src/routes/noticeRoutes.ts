import { Router } from 'express';
import { NoticeController } from '../controllers/NoticeController';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';
import { upload } from '../middlewares/uploadMiddleware';

const router = Router();
const noticeController = new NoticeController();

router.use(requireAuth);

router.get('/', requirePermission('notices', 'view'), noticeController.getNotices);
router.get('/history', requirePermission('notices', 'view'), noticeController.getHistory);
router.post('/', requirePermission('notices', 'create'), upload.array('files'), noticeController.createNotice);
router.put('/:id', requirePermission('notices', 'edit'), upload.array('files'), noticeController.updateNotice);
router.patch('/:id/pin', requirePermission('notices', 'edit'), noticeController.pinNotice);
router.delete('/:id', requirePermission('notices', 'delete'), noticeController.deleteNotice);

export default router;
