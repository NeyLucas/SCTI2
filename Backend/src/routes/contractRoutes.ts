import { Router } from 'express';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';
import { contractUpload } from '../middlewares/uploadMiddleware';
import { getContractCategories, createContractCategory } from '../controllers/auxiliaryController';
import {
  getContracts,
  getContractStats,
  getContractLogs,
  getContractById,
  createContract,
  updateContract,
  deleteContract,
  logContractDownload,
} from '../controllers/contractController';

const router = Router();

router.get('/', requireAuth, requirePermission('contracts', 'view'), getContracts);
router.get('/stats', requireAuth, requirePermission('contracts', 'view'), getContractStats);
router.get('/logs', requireAuth, requirePermission('contracts', 'view'), getContractLogs);
router.get('/categories', requireAuth, requirePermission('contracts', 'view'), getContractCategories);
router.post('/categories', requireAuth, requirePermission('contracts', 'create'), createContractCategory);

router.get('/:id', requireAuth, requirePermission('contracts', 'view'), getContractById);

router.post('/', requireAuth, requirePermission('contracts', 'create'), contractUpload.single('file'), createContract);
router.put('/:id', requireAuth, requirePermission('contracts', 'edit'), contractUpload.single('file'), updateContract);
router.delete('/:id', requireAuth, requirePermission('contracts', 'delete'), deleteContract);

router.post('/:id/log-download', requireAuth, requirePermission('contracts', 'view'), logContractDownload);

export default router;
