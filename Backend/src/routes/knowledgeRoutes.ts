import { Router } from 'express';
import { KnowledgeController } from '../controllers/knowledgeController';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';
import { upload } from '../middlewares/uploadMiddleware';

const router = Router();
const controller = new KnowledgeController();

// Rotas públicas ou autenticadas
router.get('/', requireAuth, requirePermission('knowledge_base', 'view'), (req, res) => controller.listArticles(req, res));
router.get('/categories', requireAuth, requirePermission('knowledge_base', 'view'), (req, res) => controller.listCategories(req, res));
router.post('/categories', requireAuth, requirePermission('knowledge_base', 'create'), (req, res) => controller.createCategory(req, res));
router.get('/:id', requireAuth, requirePermission('knowledge_base', 'view'), (req, res) => controller.getArticleById(req, res));

// Rotas com envio de arquivos
router.post('/upload-image', requireAuth, requirePermission('knowledge_base', 'create'), upload.single('image'), (req, res) => controller.uploadInlineImage(req, res));
router.post('/', requireAuth, requirePermission('knowledge_base', 'create'), upload.array('files', 10), (req, res) => controller.createArticle(req, res));
router.put('/:id', requireAuth, requirePermission('knowledge_base', 'edit'), upload.array('files', 10), (req, res) => controller.updateArticle(req, res));
router.delete('/:id', requireAuth, requirePermission('knowledge_base', 'delete'), (req, res) => controller.deleteArticle(req, res));

export default router;
