import { Router } from 'express';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';
import {
  getMyAccessProfile,
  listAccessProfiles,
  createAccessProfile,
  updateAccessProfile,
  deleteAccessProfile,
} from '../controllers/accessProfileController';

const router = Router();

router.use(requireAuth);

router.get('/me', getMyAccessProfile);
router.get('/', listAccessProfiles);
router.post('/', requirePermission('settings', 'edit'), createAccessProfile);
router.put('/:id', requirePermission('settings', 'edit'), updateAccessProfile);
router.delete('/:id', requirePermission('settings', 'edit'), deleteAccessProfile);

export default router;
