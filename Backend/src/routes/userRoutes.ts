import { Router } from 'express';
import { listUsers, createUser, updateUser, deleteUser, resetPassword } from '../controllers/UserController';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';

const userRoutes = Router();

userRoutes.use(requireAuth);

userRoutes.get('/', listUsers);
userRoutes.post('/', requirePermission('users', 'create'), createUser);
userRoutes.put('/:id', requirePermission('users', 'edit'), updateUser);
userRoutes.patch('/:id/password-reset', requirePermission('users', 'edit'), resetPassword);
userRoutes.delete('/:id', requirePermission('users', 'delete'), deleteUser);

export default userRoutes;
