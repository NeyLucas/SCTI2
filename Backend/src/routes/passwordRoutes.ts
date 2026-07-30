import { Router } from 'express';
import { getPasswords, createPassword, updatePassword, deletePassword } from '../controllers/passwordController';
import { requireAuth } from '../middlewares/authMiddleware';

const router = Router();

router.use(requireAuth); // Protect all routes

router.get('/', getPasswords);
router.post('/', createPassword);
router.put('/:id', updatePassword);
router.delete('/:id', deletePassword);

export default router;
