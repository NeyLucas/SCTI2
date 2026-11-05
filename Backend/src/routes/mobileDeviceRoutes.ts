import { Router } from 'express';
import { getMobiles, createMobile, updateMobile, deleteMobile } from '../controllers/mobileDeviceController';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';

const router = Router();

router.get('/', requireAuth, requirePermission('devices', 'view'), getMobiles);
router.post('/', requireAuth, requirePermission('devices', 'create'), createMobile);
router.put('/:id', requireAuth, requirePermission('devices', 'edit'), updateMobile);
router.delete('/:id', requireAuth, requirePermission('devices', 'delete'), deleteMobile);

export default router;
