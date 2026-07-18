import { Router } from 'express';
import { listUsers, createUser, deleteUser } from '../controllers/UserController';
import { requireAuth, requireAdmin } from '../middlewares/authMiddleware';

const userRoutes = Router();

userRoutes.use(requireAuth, requireAdmin);

userRoutes.get('/', listUsers);
userRoutes.post('/', createUser);
userRoutes.delete('/:id', deleteUser);

export default userRoutes;
