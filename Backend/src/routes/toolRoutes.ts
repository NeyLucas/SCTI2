import { Router } from 'express';
import { ToolController } from '../controllers/toolController';
import { requireAuth } from '../middlewares/authMiddleware';
import { upload } from '../middlewares/uploadMiddleware';

const router = Router();

router.get('/', requireAuth, ToolController.getTools);
router.get('/categories', requireAuth, ToolController.getCategories);
router.post('/', requireAuth, upload.single('file'), ToolController.createTool);
router.put('/:id', requireAuth, upload.single('file'), ToolController.updateTool);
router.patch('/:id/favorite', requireAuth, ToolController.toggleFavorite);
router.delete('/:id', requireAuth, ToolController.deleteTool);

export default router;
