import { Router } from 'express';
import { ToolController } from '../controllers/toolController';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';
import { upload } from '../middlewares/uploadMiddleware';

const router = Router();

router.get('/', requireAuth, requirePermission('tools', 'view'), ToolController.getTools);
router.get('/categories', requireAuth, requirePermission('tools', 'view'), ToolController.getCategories);
router.post('/', requireAuth, requirePermission('tools', 'create'), upload.single('file'), ToolController.createTool);
router.put('/:id', requireAuth, requirePermission('tools', 'edit'), upload.single('file'), ToolController.updateTool);
router.patch('/:id/favorite', requireAuth, requirePermission('tools', 'edit'), ToolController.toggleFavorite);
router.delete('/:id', requireAuth, requirePermission('tools', 'delete'), ToolController.deleteTool);

export default router;
