import { Router } from 'express';
import { getNetworks, createNetwork, updateNetwork, deleteNetwork } from '../controllers/networkController';
import { requireAuth } from '../middlewares/authMiddleware';

const router = Router();

router.use(requireAuth);

router.get('/', getNetworks);
router.post('/', createNetwork);
router.put('/:id', updateNetwork);
router.delete('/:id', deleteNetwork);

export default router;
