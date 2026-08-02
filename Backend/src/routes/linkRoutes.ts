import { Router } from 'express';
import { LinkController } from '../controllers/linkController';
import { requireAuth } from '../middlewares/authMiddleware';

const router = Router();

router.get('/', requireAuth, LinkController.getLinks);
router.get('/categories', requireAuth, LinkController.getCategories);
router.post('/', requireAuth, LinkController.createLink);
router.put('/:id', requireAuth, LinkController.updateLink);
router.patch('/:id/favorite', requireAuth, LinkController.toggleFavorite);
router.delete('/:id', requireAuth, LinkController.deleteLink);

export default router;
