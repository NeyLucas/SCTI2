import { Router } from 'express';
import {
  getTerms,
  getTermById,
  createTerm,
  updateTerm,
  returnTerm,
  deleteTerm,
} from '../controllers/termController';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';

const router = Router();

router.get('/', requireAuth, requirePermission('inventory', 'view'), getTerms);
router.get('/:id', requireAuth, requirePermission('inventory', 'view'), getTermById);
router.post('/', requireAuth, requirePermission('inventory', 'create'), createTerm);
router.put('/:id', requireAuth, requirePermission('inventory', 'edit'), updateTerm);
router.post('/:id/return', requireAuth, requirePermission('inventory', 'edit'), returnTerm);
router.delete('/:id', requireAuth, requirePermission('inventory', 'delete'), deleteTerm);

export default router;
