import { Router } from 'express';
import { login, register, getMe, changePassword, updateMe, getSetupStatus, setupSystem } from '../controllers/AuthController';
import { requireAuth } from '../middlewares/authMiddleware';
import { upload } from '../middlewares/uploadMiddleware';

const authRoutes = Router();

authRoutes.get('/setup-status', getSetupStatus);
authRoutes.post('/setup', setupSystem);
authRoutes.post('/login', login);
authRoutes.post('/register', register);
authRoutes.get('/me', requireAuth, getMe);
authRoutes.patch('/me', requireAuth, upload.single('avatar'), updateMe);
authRoutes.post('/change-password', requireAuth, changePassword);

export default authRoutes;
