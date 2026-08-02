import { Router, Request, Response } from 'express';
import { prisma } from '../server';
import { requireAuth } from '../middlewares/authMiddleware';

const router = Router();

router.use(requireAuth); // Protect all admin list routes

// Fetch lists to populate dropdowns in the frontend
router.get('/branches', async (req: Request, res: Response) => {
  try {
    const branches = await prisma.branch.findMany({ orderBy: { name: 'asc' } });
    res.json(branches);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch branches' });
  }
});

router.get('/password-categories', async (req: Request, res: Response) => {
  try {
    const categories = await prisma.passwordCategory.findMany({ orderBy: { name: 'asc' } });
    res.json(categories);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch password categories' });
  }
});

router.get('/ip-types', async (req: Request, res: Response) => {
  try {
    const types = await prisma.ipType.findMany({ orderBy: { name: 'asc' } });
    res.json(types);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch IP types' });
  }
});

router.get('/inventory-categories', async (req: Request, res: Response) => {
  try {
    const categories = await prisma.inventoryCategory.findMany({ orderBy: { name: 'asc' } });
    res.json(categories);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch inventory categories' });
  }
});

router.get('/knowledge-categories', async (req: Request, res: Response) => {
  try {
    const categories = await prisma.knowledgeCategory.findMany({ orderBy: { name: 'asc' } });
    res.json(categories);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch knowledge categories' });
  }
});

export default router;
