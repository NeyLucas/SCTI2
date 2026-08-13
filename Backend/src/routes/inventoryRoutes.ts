import { Router } from 'express';
import {
  getInventoryCategories,
  createInventoryCategory,
  updateInventoryCategory,
  deleteInventoryCategory,
  getInventoryItems,
  createInventoryItem,
  updateInventoryItem,
  deleteInventoryItem
} from '../controllers/inventoryController';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';

const router = Router();

// Categorias
router.get('/categories', requireAuth, requirePermission('inventory_integration', 'view'), getInventoryCategories);
router.post('/categories', requireAuth, requirePermission('inventory_integration', 'create'), createInventoryCategory);
router.put('/categories/:id', requireAuth, requirePermission('inventory_integration', 'edit'), updateInventoryCategory);
router.delete('/categories/:id', requireAuth, requirePermission('inventory_integration', 'delete'), deleteInventoryCategory);

// Itens
router.get('/items', requireAuth, requirePermission('inventory', 'view'), getInventoryItems);
router.post('/items', requireAuth, requirePermission('inventory', 'create'), createInventoryItem);
router.put('/items/:id', requireAuth, requirePermission('inventory', 'edit'), updateInventoryItem);
router.delete('/items/:id', requireAuth, requirePermission('inventory', 'delete'), deleteInventoryItem);

export default router;
