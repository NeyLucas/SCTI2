import { Router } from 'express';
import { ShareController } from '../controllers/shareController';
import { requireAuth } from '../middlewares/authMiddleware';

const router = Router();

router.post('/filekiwi', requireAuth, ShareController.shareViaFileKiwi);
router.get('/filekiwi/:webfolderId/progress', requireAuth, ShareController.getUploadProgress);

export default router;
