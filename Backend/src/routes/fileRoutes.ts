import { Router } from 'express';
import { FileController } from '../controllers/fileController';
import { requireAuth } from '../middlewares/authMiddleware';
import { upload } from '../middlewares/uploadMiddleware';

const router = Router();

router.get('/', requireAuth, FileController.getFiles);
router.get('/categories', requireAuth, FileController.getCategories);
router.post('/', requireAuth, upload.single('file'), FileController.createFile);
router.put('/:id', requireAuth, FileController.updateFile);
router.patch('/:id/favorite', requireAuth, FileController.toggleFavorite);
router.delete('/:id', requireAuth, FileController.deleteFile);

export default router;
