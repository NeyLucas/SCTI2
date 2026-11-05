import { Router } from 'express';
import { getPasswords, createPassword, updatePassword, deletePassword } from '../controllers/passwordController';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';

const router = Router();

router.use(requireAuth); // Protect all routes

router.get('/', requirePermission('passwords', 'view'), getPasswords);
router.post('/', requirePermission('passwords', 'create'), createPassword);
router.put('/:id', requirePermission('passwords', 'edit'), updatePassword);
router.delete('/:id', requirePermission('passwords', 'delete'), deletePassword);

export default router;
