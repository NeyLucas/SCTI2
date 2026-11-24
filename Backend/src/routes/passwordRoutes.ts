import { Router } from 'express';
import { getPasswords, createPassword, updatePassword, deletePassword } from '../controllers/passwordController';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';

const router = Router();

router.use(requireAuth);
router.use(requirePermission('passwords', 'view'));

router.get('/', getPasswords);
router.post('/', createPassword);
router.put('/:id', updatePassword);
router.delete('/:id', deletePassword);

export default router;
