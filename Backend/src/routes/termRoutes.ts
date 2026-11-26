import { Router } from 'express';
import {
  getTerms,
  getTermDevices,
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

router.get('/', requireAuth, requirePermission('terms', 'view'), getTerms);
router.get('/devices', requireAuth, requirePermission('terms', 'view'), getTermDevices);
router.get('/:id', requireAuth, requirePermission('terms', 'view'), getTermById);
router.post('/', requireAuth, requirePermission('inventory', 'edit'), createTerm);
router.put('/:id', requireAuth, requirePermission('terms', 'edit'), updateTerm);
router.post('/:id/return', requireAuth, requirePermission('terms', 'return'), returnTerm);
router.delete('/:id', requireAuth, requirePermission('terms', 'delete'), deleteTerm);

// Gestão de Termo Assinado pelo Colaborador
router.post('/:id/signed-term', requireAuth, requirePermission('terms', 'attach_signed'), signedTermUpload.single('file'), uploadSignedTerm);
router.delete('/:id/signed-term', requireAuth, requirePermission('terms', 'attach_signed'), removeSignedTerm);

export default router;

