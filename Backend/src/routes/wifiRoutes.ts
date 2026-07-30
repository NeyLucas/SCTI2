import { Router } from 'express';
import { getWifis, createWifi, updateWifi, deleteWifi } from '../controllers/wifiController';
import { requireAuth } from '../middlewares/authMiddleware';

const router = Router();

router.use(requireAuth); // Protect all routes

router.get('/', getWifis);
router.post('/', createWifi);
router.put('/:id', updateWifi);
router.delete('/:id', deleteWifi);

export default router;
