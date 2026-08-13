import { Router } from 'express';
import { getNotebooks, createNotebook, updateNotebook, deleteNotebook } from '../controllers/notebookController';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';

const router = Router();

router.get('/', requireAuth, requirePermission('notebooks', 'view'), getNotebooks);
router.post('/', requireAuth, requirePermission('notebooks', 'create'), createNotebook);
router.put('/:id', requireAuth, requirePermission('notebooks', 'edit'), updateNotebook);
router.delete('/:id', requireAuth, requirePermission('notebooks', 'delete'), deleteNotebook);

export default router;
