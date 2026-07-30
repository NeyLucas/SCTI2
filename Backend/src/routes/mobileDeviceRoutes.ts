import { Router } from 'express';
import { getMobiles, createMobile, updateMobile, deleteMobile } from '../controllers/mobileDeviceController';

const router = Router();

router.get('/', getMobiles);
router.post('/', createMobile);
router.put('/:id', updateMobile);
router.delete('/:id', deleteMobile);

export default router;
