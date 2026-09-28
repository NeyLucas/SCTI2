import { Router } from 'express';
import {
  getTerms,
  getTermById,
  createTerm,
  updateTerm,
  returnTerm,
  deleteTerm,
  uploadSignedTerm,
  removeSignedTerm,
} from '../controllers/termController';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';
import { signedTermUpload } from '../middlewares/uploadMiddleware';

const router = Router();

router.get('/', requireAuth, requirePermission('inventory', 'view'), getTerms);
router.get('/:id', requireAuth, requirePermission('inventory', 'view'), getTermById);
router.post('/', requireAuth, requirePermission('inventory', 'create'), createTerm);
router.put('/:id', requireAuth, requirePermission('inventory', 'edit'), updateTerm);
router.post('/:id/return', requireAuth, requirePermission('inventory', 'edit'), returnTerm);
router.delete('/:id', requireAuth, requirePermission('inventory', 'delete'), deleteTerm);

// Gestão de Termo Assinado pelo Colaborador
router.post('/:id/signed-term', requireAuth, requirePermission('inventory', 'edit'), signedTermUpload.single('file'), uploadSignedTerm);
router.delete('/:id/signed-term', requireAuth, requirePermission('inventory', 'edit'), removeSignedTerm);

export default router;

