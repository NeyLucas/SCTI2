import { Router } from 'express';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';
import {
  getDepartments, createDepartment, updateDepartment, deleteDepartment,
  getBranches, createBranch, updateBranch, deleteBranch,
  getPasswordCategories, createPasswordCategory, updatePasswordCategory, deletePasswordCategory,
  getIpTypes, createIpType, updateIpType, deleteIpType,
  getInventoryCategories, createInventoryCategory, updateInventoryCategory, deleteInventoryCategory,
  getTaskPriorities, createTaskPriority, updateTaskPriority, deleteTaskPriority,
  getNoticePriorities, createNoticePriority, updateNoticePriority, deleteNoticePriority,
  getLinkCategories, createLinkCategory, updateLinkCategory, deleteLinkCategory,
  getFileCategories, createFileCategory, updateFileCategory, deleteFileCategory,
  getToolCategories, createToolCategory, updateToolCategory, deleteToolCategory,
  getKnowledgeCategories, createKnowledgeCategory, updateKnowledgeCategory, deleteKnowledgeCategory,
  getContractCategories, createContractCategory, updateContractCategory, deleteContractCategory
} from '../controllers/auxiliaryController';

const router = Router();

router.use(requireAuth);

// Departments (Setores)
router.get('/departments', getDepartments);
router.post('/departments', requirePermission('departments', 'create'), createDepartment);
router.put('/departments/:id', requirePermission('departments', 'edit'), updateDepartment);
router.delete('/departments/:id', requirePermission('departments', 'delete'), deleteDepartment);

// Branches (Filiais)
router.get('/branches', getBranches);
router.post('/branches', requirePermission('branches', 'create'), createBranch);
router.put('/branches/:id', requirePermission('branches', 'edit'), updateBranch);
router.delete('/branches/:id', requirePermission('branches', 'delete'), deleteBranch);

// Password Categories (Isolamento estrito por cofre — requer passwords:view + membro explícito)
router.get('/password-categories', requirePermission('passwords', 'view'), getPasswordCategories);
router.post('/password-categories', requirePermission('passwords', 'view'), createPasswordCategory);
router.put('/password-categories/:id', requirePermission('passwords', 'view'), updatePasswordCategory);
router.delete('/password-categories/:id', requirePermission('passwords', 'view'), deletePasswordCategory);

// IP Types
router.get('/ip-types', getIpTypes);
router.post('/ip-types', requirePermission('base_categories', 'create'), createIpType);
router.put('/ip-types/:id', requirePermission('base_categories', 'edit'), updateIpType);
router.delete('/ip-types/:id', requirePermission('base_categories', 'delete'), deleteIpType);

// Inventory Categories
router.get('/inventory-categories', getInventoryCategories);
router.post('/inventory-categories', requirePermission('base_categories', 'create'), createInventoryCategory);
router.put('/inventory-categories/:id', requirePermission('base_categories', 'edit'), updateInventoryCategory);
router.delete('/inventory-categories/:id', requirePermission('base_categories', 'delete'), deleteInventoryCategory);

// Task Priorities
router.get('/task-priorities', getTaskPriorities);
router.post('/task-priorities', requirePermission('priority_management', 'create'), createTaskPriority);
router.put('/task-priorities/:id', requirePermission('priority_management', 'edit'), updateTaskPriority);
router.delete('/task-priorities/:id', requirePermission('priority_management', 'delete'), deleteTaskPriority);

// Notice Priorities
router.get('/notice-priorities', getNoticePriorities);
router.post('/notice-priorities', requirePermission('priority_management', 'create'), createNoticePriority);
router.put('/notice-priorities/:id', requirePermission('priority_management', 'edit'), updateNoticePriority);
router.delete('/notice-priorities/:id', requirePermission('priority_management', 'delete'), deleteNoticePriority);

// Link Categories
router.get('/link-categories', getLinkCategories);
router.post('/link-categories', requirePermission('base_categories', 'create'), createLinkCategory);
router.put('/link-categories/:id', requirePermission('base_categories', 'edit'), updateLinkCategory);
router.delete('/link-categories/:id', requirePermission('base_categories', 'delete'), deleteLinkCategory);

// File Categories
router.get('/file-categories', getFileCategories);
router.post('/file-categories', requirePermission('base_categories', 'create'), createFileCategory);
router.put('/file-categories/:id', requirePermission('base_categories', 'edit'), updateFileCategory);
router.delete('/file-categories/:id', requirePermission('base_categories', 'delete'), deleteFileCategory);

// Tool Categories
router.get('/tool-categories', getToolCategories);
router.post('/tool-categories', requirePermission('base_categories', 'create'), createToolCategory);
router.put('/tool-categories/:id', requirePermission('base_categories', 'edit'), updateToolCategory);
router.delete('/tool-categories/:id', requirePermission('base_categories', 'delete'), deleteToolCategory);

// Knowledge Categories
router.get('/knowledge-categories', getKnowledgeCategories);
router.post('/knowledge-categories', requirePermission('base_categories', 'create'), createKnowledgeCategory);
router.put('/knowledge-categories/:id', requirePermission('base_categories', 'edit'), updateKnowledgeCategory);
router.delete('/knowledge-categories/:id', requirePermission('base_categories', 'delete'), deleteKnowledgeCategory);

// Contract Categories
router.get('/contract-categories', getContractCategories);
router.post('/contract-categories', requirePermission('base_categories', 'create'), createContractCategory);
router.put('/contract-categories/:id', requirePermission('base_categories', 'edit'), updateContractCategory);
router.delete('/contract-categories/:id', requirePermission('base_categories', 'delete'), deleteContractCategory);

export default router;
