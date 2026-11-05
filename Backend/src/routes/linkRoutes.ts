import { Router } from 'express';
import { LinkController } from '../controllers/linkController';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';

const router = Router();

router.get('/', requireAuth, requirePermission('links', 'view'), LinkController.getLinks);
router.get('/categories', requireAuth, requirePermission('links', 'view'), LinkController.getCategories);
router.post('/', requireAuth, requirePermission('links', 'create'), LinkController.createLink);
router.put('/:id', requireAuth, requirePermission('links', 'edit'), LinkController.updateLink);
router.patch('/:id/favorite', requireAuth, requirePermission('links', 'edit'), LinkController.toggleFavorite);
router.delete('/:id', requireAuth, requirePermission('links', 'delete'), LinkController.deleteLink);

export default router;
