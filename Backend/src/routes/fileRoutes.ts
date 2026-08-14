import { Router } from 'express';
import { FileController } from '../controllers/fileController';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';
import { upload } from '../middlewares/uploadMiddleware';

const router = Router();

router.get('/', requireAuth, requirePermission('files', 'view'), FileController.getFiles);
router.get('/categories', requireAuth, requirePermission('files', 'view'), FileController.getCategories);
router.post('/', requireAuth, requirePermission('files', 'create'), upload.single('file'), FileController.createFile);
router.put('/:id', requireAuth, requirePermission('files', 'edit'), FileController.updateFile);
router.patch('/:id/favorite', requireAuth, requirePermission('files', 'edit'), FileController.toggleFavorite);
router.delete('/:id', requireAuth, requirePermission('files', 'delete'), FileController.deleteFile);

export default router;
