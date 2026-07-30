import { Router } from 'express';
import { getIps, createIp, updateIp, deleteIp } from '../controllers/ipController';
import { requireAuth } from '../middlewares/authMiddleware';

const router = Router();

router.use(requireAuth);

router.get('/', getIps);
router.post('/', createIp);
router.put('/:id', updateIp);
router.delete('/:id', deleteIp);

export default router;
