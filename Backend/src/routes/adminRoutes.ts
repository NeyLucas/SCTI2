import { Router, Request, Response } from 'express';
import { prisma } from '../server';
import { requireAuth, AuthRequest } from '../middlewares/authMiddleware';
import { requirePermission } from '../middlewares/rbacMiddleware';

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

router.get('/password-categories', requirePermission('passwords', 'view'), async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Não autorizado.' });
    }
    const vaultId = typeof req.query.vaultId === 'string' ? req.query.vaultId.trim() : '';
    if (!vaultId) {
      return res.status(400).json({ error: 'O parâmetro vaultId é obrigatório.' });
    }

    const membership = await prisma.passwordVaultMember.findUnique({
      where: { vaultId_userId: { vaultId, userId: req.user.userId } },
    });
    if (!membership) {
      return res.status(403).json({ error: 'Acesso negado. Você não é membro deste cofre.' });
    }

    const categories = await prisma.passwordCategory.findMany({
      where: { vaultId },
      include: { _count: { select: { passwords: true } } },
      orderBy: { name: 'asc' },
    });
    return res.json(categories);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch password categories' });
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
