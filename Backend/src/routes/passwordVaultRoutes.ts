import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';
import {
  getMyVaults,
  getAdminVaults,
  getAdminVaultCandidates,
  createVault,
  updateVault,
  deleteVault,
  transferVaultManager,
  getVaultMembers,
  getVaultMemberCandidates,
  addVaultMember,
  updateVaultMemberRole,
  removeVaultMember,
  getVaultCategories,
  createVaultCategory,
  updateVaultCategory,
  deleteVaultCategory,
} from '../controllers/passwordVaultController';

const router = Router();

router.use(requireAuth);

router.get('/mine', requirePermission('passwords', 'view'), getMyVaults);
router.get('/admin', requirePermission('passwords', 'create'), getAdminVaults);
router.get('/admin/candidates', requirePermission('passwords', 'create'), getAdminVaultCandidates);

router.post('/', requirePermission('passwords', 'create'), createVault);
router.put('/:vaultId', requirePermission('passwords', 'edit'), updateVault);
router.delete('/:vaultId', requirePermission('passwords', 'delete'), deleteVault);
router.post('/:vaultId/transfer-manager', requireAdmin, transferVaultManager);

// Membros do cofre (ZERO bypass de Admin — somente MANAGER explícito do cofre)
router.get('/:vaultId/members', requirePermission('passwords', 'view'), getVaultMembers);
router.get('/:vaultId/candidates', requirePermission('passwords', 'view'), getVaultMemberCandidates);
router.post('/:vaultId/members', requirePermission('passwords', 'view'), addVaultMember);
router.put('/:vaultId/members/:userId', requirePermission('passwords', 'view'), updateVaultMemberRole);
router.delete('/:vaultId/members/:userId', requirePermission('passwords', 'view'), removeVaultMember);

// Categorias isoladas do cofre (ZERO bypass de Admin)
router.get('/:vaultId/categories', requirePermission('passwords', 'view'), getVaultCategories);
router.post('/:vaultId/categories', requirePermission('passwords', 'view'), createVaultCategory);
router.put('/:vaultId/categories/:categoryId', requirePermission('passwords', 'view'), updateVaultCategory);
router.delete('/:vaultId/categories/:categoryId', requirePermission('passwords', 'view'), deleteVaultCategory);

export default router;
