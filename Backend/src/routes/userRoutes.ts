import { Router } from 'express';
import { listUsers, createUser, updateUser, deleteUser, resetPassword } from '../controllers/UserController';
import { requireAuth, requireAdmin } from '../middlewares/authMiddleware';

const userRoutes = Router();

userRoutes.use(requireAuth);

userRoutes.get('/', requireAdmin, listUsers);
userRoutes.post('/', requireAdmin, createUser);
userRoutes.put('/:id', requireAdmin, updateUser);
userRoutes.patch('/:id/password-reset', requireAdmin, resetPassword);
userRoutes.delete('/:id', requireAdmin, deleteUser);

export default userRoutes;
