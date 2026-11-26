import { Router } from 'express';
import { login, register, getMe, changePassword, updateMe, getSetupStatus, setupSystem } from '../controllers/AuthController';
import { requireAuth } from '../middlewares/authMiddleware';
import { avatarUpload } from '../middlewares/uploadMiddleware';
import rateLimit from 'express-rate-limit';

const authRoutes = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 10, // Limita a 10 requisições por IP na janela
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false, trustProxy: false },
  message: { error: 'Muitas tentativas de login a partir deste IP, tente novamente após 15 minutos.' }
});

authRoutes.get('/setup-status', getSetupStatus);
authRoutes.post('/setup', loginLimiter, setupSystem);
authRoutes.post('/login', loginLimiter, login);
authRoutes.post('/register', loginLimiter, register);
authRoutes.get('/me', requireAuth, getMe);
authRoutes.patch('/me', requireAuth, avatarUpload.single('avatar'), updateMe);
authRoutes.post('/change-password', requireAuth, changePassword);

export default authRoutes;
