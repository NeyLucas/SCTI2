import { Router } from 'express';
import { getNotebooks, createNotebook, updateNotebook, deleteNotebook } from '../controllers/notebookController';

const router = Router();

router.get('/', getNotebooks);
router.post('/', createNotebook);
router.put('/:id', updateNotebook);
router.delete('/:id', deleteNotebook);

export default router;
