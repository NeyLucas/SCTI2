import { Router } from 'express';
import { getIps, createIp, updateIp, deleteIp } from '../controllers/ipController';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';

const router = Router();

router.use(requireAuth);

router.get('/', requirePermission('network', 'view'), getIps);
router.post('/', requirePermission('network', 'create'), createIp);
router.put('/:id', requirePermission('network', 'edit'), updateIp);
router.delete('/:id', requirePermission('network', 'delete'), deleteIp);

export default router;
