import { Router } from 'express';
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


// Link Categories
router.get('/link-categories', getLinkCategories);
router.post('/link-categories', createLinkCategory);
router.put('/link-categories/:id', updateLinkCategory);
router.delete('/link-categories/:id', deleteLinkCategory);

// File Categories
router.get('/file-categories', getFileCategories);
router.post('/file-categories', createFileCategory);
router.put('/file-categories/:id', updateFileCategory);
router.delete('/file-categories/:id', deleteFileCategory);

// Tool Categories
router.get('/tool-categories', getToolCategories);
router.post('/tool-categories', createToolCategory);
router.put('/tool-categories/:id', updateToolCategory);
router.delete('/tool-categories/:id', deleteToolCategory);

// Knowledge Categories
router.get('/knowledge-categories', getKnowledgeCategories);
router.post('/knowledge-categories', createKnowledgeCategory);
router.put('/knowledge-categories/:id', updateKnowledgeCategory);
router.delete('/knowledge-categories/:id', deleteKnowledgeCategory);
