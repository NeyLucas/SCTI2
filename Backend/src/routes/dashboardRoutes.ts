import { Router } from 'express';
import { DashboardController } from '../controllers/DashboardController';
import { requireAuth } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';

const router = Router();
const dashboardController = new DashboardController();

router.use(requireAuth);

router.get('/stats', requirePermission('dashboard', 'view'), dashboardController.getStats);

export default router;
