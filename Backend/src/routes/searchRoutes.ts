import { Router } from 'express';
import { globalSearch } from '../controllers/SearchController';
import { requireAuth } from '../middlewares/authMiddleware';

const router = Router();

router.get('/', requireAuth, globalSearch);

export default router;
