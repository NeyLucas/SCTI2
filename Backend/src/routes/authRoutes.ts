import { Router } from 'express';
import { login, register, getMe, changePassword } from '../controllers/AuthController';
import { requireAuth } from '../middlewares/authMiddleware';

const authRoutes = Router();

authRoutes.post('/login', login);
authRoutes.post('/register', register);
authRoutes.get('/me', requireAuth, getMe);
authRoutes.post('/change-password', requireAuth, changePassword);

export default authRoutes;
