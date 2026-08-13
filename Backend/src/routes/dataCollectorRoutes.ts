import { Router } from 'express';
import { getCollectors, createCollector, updateCollector, deleteCollector } from '../controllers/dataCollectorController';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';

const router = Router();

router.get('/', requireAuth, requirePermission('collectors', 'view'), getCollectors);
router.post('/', requireAuth, requirePermission('collectors', 'create'), createCollector);
router.put('/:id', requireAuth, requirePermission('collectors', 'edit'), updateCollector);
router.delete('/:id', requireAuth, requirePermission('collectors', 'delete'), deleteCollector);

export default router;
