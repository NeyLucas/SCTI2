import { Router } from 'express';
import { KnowledgeController } from '../controllers/knowledgeController';
import { requireAuth } from '../middlewares/authMiddleware';
import { upload } from '../middlewares/uploadMiddleware';

const router = Router();
const controller = new KnowledgeController();

// Rotas públicas ou autenticadas
router.get('/', requireAuth, (req, res) => controller.listArticles(req, res));
router.get('/categories', requireAuth, (req, res) => controller.listCategories(req, res));
router.post('/categories', requireAuth, (req, res) => controller.createCategory(req, res));
router.get('/:id', requireAuth, (req, res) => controller.getArticleById(req, res));

// Rotas com envio de arquivos
router.post('/upload-image', requireAuth, upload.single('image'), (req, res) => controller.uploadInlineImage(req, res));
router.post('/', requireAuth, upload.array('files', 10), (req, res) => controller.createArticle(req, res));
router.put('/:id', requireAuth, upload.array('files', 10), (req, res) => controller.updateArticle(req, res));
router.delete('/:id', requireAuth, (req, res) => controller.deleteArticle(req, res));

export default router;
