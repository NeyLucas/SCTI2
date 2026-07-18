import { Router } from 'express';
import { login, register, getMe } from '../controllers/AuthController';
import { requireAuth } from '../middlewares/authMiddleware';

const authRoutes = Router();

authRoutes.post('/login', login);
authRoutes.post('/register', register);
authRoutes.get('/me', requireAuth, getMe);

export default authRoutes;
