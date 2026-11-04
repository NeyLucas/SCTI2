import { Router } from 'express';
import { ShareController } from '../controllers/shareController';
import { requireAuth } from '../middlewares/authMiddleware';

const router = Router();

router.post('/filekiwi', requireAuth, ShareController.shareViaFileKiwi);

export default router;
