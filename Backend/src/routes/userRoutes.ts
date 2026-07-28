import { Router } from 'express';
import { listUsers, createUser, deleteUser } from '../controllers/UserController';
import { requireAuth, requireAdmin } from '../middlewares/authMiddleware';

const userRoutes = Router();

userRoutes.use(requireAuth);

userRoutes.get('/', listUsers);
userRoutes.post('/', requireAdmin, createUser);
userRoutes.delete('/:id', requireAdmin, deleteUser);

export default userRoutes;
