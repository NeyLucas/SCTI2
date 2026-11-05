import { Router } from 'express';
import { getSettings, saveSettings, uploadBrandImage, getDiagnostics, getPublicSettings } from '../controllers/settingsController';
import { requireAuth } from '../middlewares/authMiddleware';
import { brandUpload } from '../middlewares/uploadMiddleware';

const router = Router();

router.get('/public', getPublicSettings);
router.get('/', requireAuth, getSettings);
router.post('/', requireAuth, saveSettings);
router.post('/brand-upload', requireAuth, brandUpload.single('file'), uploadBrandImage);
router.get('/diagnostics', requireAuth, getDiagnostics);

export default router;
