import { Router } from 'express';
import { getCollectors, createCollector, updateCollector, deleteCollector } from '../controllers/dataCollectorController';

const router = Router();

router.get('/', getCollectors);
router.post('/', createCollector);
router.put('/:id', updateCollector);
router.delete('/:id', deleteCollector);

export default router;
