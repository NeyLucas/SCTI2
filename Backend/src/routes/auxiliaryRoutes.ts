import { Router } from 'express';
import {
  getBranches, createBranch, updateBranch, deleteBranch,
  getPasswordCategories, createPasswordCategory, updatePasswordCategory, deletePasswordCategory,
  getIpTypes, createIpType, updateIpType, deleteIpType,
  getInventoryCategories, createInventoryCategory, updateInventoryCategory, deleteInventoryCategory,
  getTaskPriorities, createTaskPriority, updateTaskPriority, deleteTaskPriority,
  getNoticePriorities, createNoticePriority, updateNoticePriority, deleteNoticePriority
} from '../controllers/auxiliaryController';

const router = Router();

// Branches (Filiais)
router.get('/branches', getBranches);
router.post('/branches', createBranch);
router.put('/branches/:id', updateBranch);
router.delete('/branches/:id', deleteBranch);

// Password Categories
router.get('/password-categories', getPasswordCategories);
router.post('/password-categories', createPasswordCategory);
router.put('/password-categories/:id', updatePasswordCategory);
router.delete('/password-categories/:id', deletePasswordCategory);

// IP Types
router.get('/ip-types', getIpTypes);
router.post('/ip-types', createIpType);
router.put('/ip-types/:id', updateIpType);
router.delete('/ip-types/:id', deleteIpType);

// Inventory Categories
router.get('/inventory-categories', getInventoryCategories);
router.post('/inventory-categories', createInventoryCategory);
router.put('/inventory-categories/:id', updateInventoryCategory);
router.delete('/inventory-categories/:id', deleteInventoryCategory);

// Task Priorities
router.get('/task-priorities', getTaskPriorities);
router.post('/task-priorities', createTaskPriority);
router.put('/task-priorities/:id', updateTaskPriority);
router.delete('/task-priorities/:id', deleteTaskPriority);

// Notice Priorities
router.get('/notice-priorities', getNoticePriorities);
router.post('/notice-priorities', createNoticePriority);
router.put('/notice-priorities/:id', updateNoticePriority);
router.delete('/notice-priorities/:id', deleteNoticePriority);

export default router;
