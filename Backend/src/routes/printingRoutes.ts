import { Router } from 'express';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';
import {
  getPrintingConfig,
  updatePrintingConfig,
  getPrintingSectors,
  getPrinters,
  createPrinter,
  updatePrinter,
  togglePrinterStatus,
  deletePrinter,
  getMonthlyBatches,
  getMonthStatus,
  getMonthlyBatchById,
  createMonthlyBatch,
  deleteMonthlyBatch,
} from '../controllers/printingController';

const router = Router();

router.get('/config', requireAuth, requirePermission('printing', 'view'), getPrintingConfig);
router.put('/config', requireAuth, requirePermission('printing', 'edit'), updatePrintingConfig);

router.get('/sectors', requireAuth, requirePermission('printing', 'view'), getPrintingSectors);

router.get('/printers', requireAuth, requirePermission('printing', 'view'), getPrinters);
router.post('/printers', requireAuth, requirePermission('printing', 'edit'), createPrinter);
router.put('/printers/:id', requireAuth, requirePermission('printing', 'edit'), updatePrinter);
router.patch('/printers/:id/toggle', requireAuth, requirePermission('printing', 'edit'), togglePrinterStatus);
router.delete('/printers/:id', requireAuth, requirePermission('printing', 'edit'), deletePrinter);

router.get('/batches', requireAuth, requirePermission('printing', 'view'), getMonthlyBatches);
router.get('/batches/by-month/:month', requireAuth, requirePermission('printing', 'view'), getMonthStatus);
router.get('/batches/:id', requireAuth, requirePermission('printing', 'view'), getMonthlyBatchById);
router.post('/batches', requireAuth, requirePermission('printing', 'create'), createMonthlyBatch);
router.delete('/batches/:id', requireAuth, requirePermission('printing', 'delete'), deleteMonthlyBatch);

export default router;
