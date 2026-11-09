import { Router } from 'express';
import {
  getInventoryCategories,
  createInventoryCategory,
  updateInventoryCategory,
  deleteInventoryCategory,
  getInventoryItems,
  createInventoryItem,
  updateInventoryItem,
  deleteInventoryItem,
  createInventoryTransaction,
  createBatchTransactions,
  getInventoryAllocations,
  updateInventoryAllocation,
  returnInventoryAllocation
} from '../controllers/inventoryController';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';

const router = Router();

// Categorias
router.get('/categories', requireAuth, getInventoryCategories);
router.post('/categories', requireAuth, requirePermission('base_categories', 'create'), createInventoryCategory);
router.put('/categories/:id', requireAuth, requirePermission('base_categories', 'edit'), updateInventoryCategory);
router.delete('/categories/:id', requireAuth, requirePermission('base_categories', 'delete'), deleteInventoryCategory);

// Itens
router.get('/items', requireAuth, requirePermission('inventory', 'view'), getInventoryItems);
router.post('/items', requireAuth, requirePermission('inventory', 'create'), createInventoryItem);
router.put('/items/:id', requireAuth, requirePermission('inventory', 'edit'), updateInventoryItem);
router.delete('/items/:id', requireAuth, requirePermission('inventory', 'delete'), deleteInventoryItem);

// Movimentações (Entrada/Saída)
router.post('/transaction', requireAuth, requirePermission('inventory', 'edit'), createInventoryTransaction);
router.post('/batch-transaction', requireAuth, requirePermission('inventory', 'edit'), createBatchTransactions);

// Alocações / Custódia (Quem está com o quê)
router.get('/allocations', requireAuth, requirePermission('inventory', 'view'), getInventoryAllocations);
router.put('/allocations/:id', requireAuth, requirePermission('inventory', 'edit'), updateInventoryAllocation);
router.post('/allocations/:id/return', requireAuth, requirePermission('inventory', 'edit'), returnInventoryAllocation);

export default router;
