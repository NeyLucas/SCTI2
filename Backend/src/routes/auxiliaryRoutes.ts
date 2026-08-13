import { Router } from 'express';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';
import {
  getBranches, createBranch, updateBranch, deleteBranch,
  getPasswordCategories, createPasswordCategory, updatePasswordCategory, deletePasswordCategory,
  getIpTypes, createIpType, updateIpType, deleteIpType,
  getInventoryCategories, createInventoryCategory, updateInventoryCategory, deleteInventoryCategory,
  getTaskPriorities, createTaskPriority, updateTaskPriority, deleteTaskPriority,
  getNoticePriorities, createNoticePriority, updateNoticePriority, deleteNoticePriority,
  getLinkCategories, createLinkCategory, updateLinkCategory, deleteLinkCategory,
  getFileCategories, createFileCategory, updateFileCategory, deleteFileCategory,
  getToolCategories, createToolCategory, updateToolCategory, deleteToolCategory,
  getKnowledgeCategories, createKnowledgeCategory, updateKnowledgeCategory, deleteKnowledgeCategory
} from '../controllers/auxiliaryController';

const router = Router();

router.use(requireAuth);

// Branches (Filiais)
router.get('/branches', requirePermission('branches', 'view'), getBranches);
router.post('/branches', requirePermission('branches', 'create'), createBranch);
router.put('/branches/:id', requirePermission('branches', 'edit'), updateBranch);
router.delete('/branches/:id', requirePermission('branches', 'delete'), deleteBranch);

// Password Categories
router.get('/password-categories', requirePermission('base_registers', 'view'), getPasswordCategories);
router.post('/password-categories', requirePermission('base_registers', 'create'), createPasswordCategory);
router.put('/password-categories/:id', requirePermission('base_registers', 'edit'), updatePasswordCategory);
router.delete('/password-categories/:id', requirePermission('base_registers', 'delete'), deletePasswordCategory);

// IP Types
router.get('/ip-types', requirePermission('base_registers', 'view'), getIpTypes);
router.post('/ip-types', requirePermission('base_registers', 'create'), createIpType);
router.put('/ip-types/:id', requirePermission('base_registers', 'edit'), updateIpType);
router.delete('/ip-types/:id', requirePermission('base_registers', 'delete'), deleteIpType);

// Inventory Categories
router.get('/inventory-categories', requirePermission('base_registers', 'view'), getInventoryCategories);
router.post('/inventory-categories', requirePermission('base_registers', 'create'), createInventoryCategory);
router.put('/inventory-categories/:id', requirePermission('base_registers', 'edit'), updateInventoryCategory);
router.delete('/inventory-categories/:id', requirePermission('base_registers', 'delete'), deleteInventoryCategory);

// Task Priorities
router.get('/task-priorities', requirePermission('priority_management', 'view'), getTaskPriorities);
router.post('/task-priorities', requirePermission('priority_management', 'create'), createTaskPriority);
router.put('/task-priorities/:id', requirePermission('priority_management', 'edit'), updateTaskPriority);
router.delete('/task-priorities/:id', requirePermission('priority_management', 'delete'), deleteTaskPriority);

// Notice Priorities
router.get('/notice-priorities', requirePermission('priority_management', 'view'), getNoticePriorities);
router.post('/notice-priorities', requirePermission('priority_management', 'create'), createNoticePriority);
router.put('/notice-priorities/:id', requirePermission('priority_management', 'edit'), updateNoticePriority);
router.delete('/notice-priorities/:id', requirePermission('priority_management', 'delete'), deleteNoticePriority);

// Link Categories
router.get('/link-categories', requirePermission('base_registers', 'view'), getLinkCategories);
router.post('/link-categories', requirePermission('base_registers', 'create'), createLinkCategory);
router.put('/link-categories/:id', requirePermission('base_registers', 'edit'), updateLinkCategory);
router.delete('/link-categories/:id', requirePermission('base_registers', 'delete'), deleteLinkCategory);

// File Categories
router.get('/file-categories', requirePermission('base_registers', 'view'), getFileCategories);
router.post('/file-categories', requirePermission('base_registers', 'create'), createFileCategory);
router.put('/file-categories/:id', requirePermission('base_registers', 'edit'), updateFileCategory);
router.delete('/file-categories/:id', requirePermission('base_registers', 'delete'), deleteFileCategory);

// Tool Categories
router.get('/tool-categories', requirePermission('base_registers', 'view'), getToolCategories);
router.post('/tool-categories', requirePermission('base_registers', 'create'), createToolCategory);
router.put('/tool-categories/:id', requirePermission('base_registers', 'edit'), updateToolCategory);
router.delete('/tool-categories/:id', requirePermission('base_registers', 'delete'), deleteToolCategory);

// Knowledge Categories
router.get('/knowledge-categories', requirePermission('base_registers', 'view'), getKnowledgeCategories);
router.post('/knowledge-categories', requirePermission('base_registers', 'create'), createKnowledgeCategory);
router.put('/knowledge-categories/:id', requirePermission('base_registers', 'edit'), updateKnowledgeCategory);
router.delete('/knowledge-categories/:id', requirePermission('base_registers', 'delete'), deleteKnowledgeCategory);

export default router;
