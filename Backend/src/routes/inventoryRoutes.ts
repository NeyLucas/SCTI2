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

const router = Router();

// Categorias
router.get('/categories', getInventoryCategories);
router.post('/categories', createInventoryCategory);
router.put('/categories/:id', updateInventoryCategory);
router.delete('/categories/:id', deleteInventoryCategory);

// Itens
router.get('/items', getInventoryItems);
router.post('/items', createInventoryItem);
router.put('/items/:id', updateInventoryItem);
router.delete('/items/:id', deleteInventoryItem);

export default router;
