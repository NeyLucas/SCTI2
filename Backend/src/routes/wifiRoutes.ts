import { Router } from 'express';
import { getWifis, createWifi, updateWifi, deleteWifi } from '../controllers/wifiController';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';

const router = Router();

router.use(requireAuth); // Protect all routes

router.get('/', requirePermission('wifis', 'view'), getWifis);
router.post('/', requirePermission('wifis', 'create'), createWifi);
router.put('/:id', requirePermission('wifis', 'edit'), updateWifi);
router.delete('/:id', requirePermission('wifis', 'delete'), deleteWifi);

export default router;
