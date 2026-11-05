import { Router } from 'express';
import { getNetworks, createNetwork, updateNetwork, deleteNetwork } from '../controllers/networkController';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';

const router = Router();

router.use(requireAuth);

router.get('/', requirePermission('network', 'view'), getNetworks);
router.post('/', requirePermission('network', 'create'), createNetwork);
router.put('/:id', requirePermission('network', 'edit'), updateNetwork);
router.delete('/:id', requirePermission('network', 'delete'), deleteNetwork);

export default router;
