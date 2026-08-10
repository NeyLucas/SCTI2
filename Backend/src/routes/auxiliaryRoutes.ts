import { Router } from 'express';
import { 
  getBranches, createBranch, updateBranch, deleteBranch,
  getPasswordCategories, createPasswordCategory, updatePasswordCategory, deletePasswordCategory,
  getIpTypes, createIpType, updateIpType, deleteIpType,
  getInventoryCategories, createInventoryCategory, updateInventoryCategory, deleteInventoryCategory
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

export default router;
