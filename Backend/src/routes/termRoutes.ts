import { Router } from 'express';
import {
  getTerms,
  getTermById,
  createTerm,
  updateTerm,
  returnTerm,
  deleteTerm,
} from '../controllers/termController';
import { requireAuth } from '../middlewares/authMiddleware';

const router = Router();

router.get('/', requireAuth, getTerms);
router.get('/:id', requireAuth, getTermById);
router.post('/', requireAuth, createTerm);
router.put('/:id', requireAuth, updateTerm);
router.post('/:id/return', requireAuth, returnTerm);
router.delete('/:id', requireAuth, deleteTerm);

export default router;
