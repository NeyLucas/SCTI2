import { Request, Response } from 'express';
import { prisma } from '../server';
import { z } from 'zod';
import { AuthRequest } from '../middlewares/authMiddleware';

const createSchema = z.object({
  name: z.string().trim().min(1, 'O nome é obrigatório'),
});

const updateSchema = z.object({
  name: z.string().trim().min(1, 'O nome é obrigatório'),
});

const priorityCreateSchema = z.object({
  name: z.string().min(1, 'O nome é obrigatório'),
  color: z.string().min(4, 'A cor é obrigatória'),
});

const priorityUpdateSchema = z.object({
  name: z.string().min(1, 'O nome é obrigatório'),
  color: z.string().min(4, 'A cor é obrigatória'),
});

const departmentSchema = z.object({
  name: z
    .string({ message: 'O nome do setor é obrigatório.' })
    .trim()
    .min(2, 'O nome do setor deve ter no mínimo 2 caracteres.')
    .max(80, 'O nome do setor deve ter no máximo 80 caracteres.'),
});

// Departments (Setores)
export const getDepartments = async (req: Request, res: Response) => {
  try {
    const departments = await prisma.department.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: { users: true },
        },
      },
    });
    return res.json(departments);
  } catch (error) {
    return res.status(500).json({ error: 'Erro ao buscar setores' });
  }
};

export const createDepartment = async (req: Request, res: Response) => {
  try {
    const { name } = departmentSchema.parse(req.body);
    const existing = await prisma.department.findFirst({
      where: { name: { equals: name, mode: 'insensitive' } },
    });
    if (existing) {
      return res.status(400).json({ error: 'Setor já cadastrado.' });
    }
    const department = await prisma.department.create({
      data: { name },
      include: { _count: { select: { users: true } } },
    });
    return res.status(201).json(department);
  } catch (error: any) {
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Setor já cadastrado.' });
    }
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.issues.map(i => i.message).join(', ') });
    }
    return res.status(400).json({ error: 'Erro ao criar setor' });
  }
};

export const updateDepartment = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { name } = departmentSchema.parse(req.body);
    const duplicate = await prisma.department.findFirst({
      where: { id: { not: id }, name: { equals: name, mode: 'insensitive' } },
    });
    if (duplicate) {
      return res.status(400).json({ error: 'Setor já cadastrado.' });
    }
    const department = await prisma.department.update({
      where: { id },
      data: { name },
      include: { _count: { select: { users: true } } },
    });
    return res.json(department);
  } catch (error: any) {
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Setor já cadastrado.' });
    }
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Setor não encontrado.' });
    }
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.issues.map(i => i.message).join(', ') });
    }
    return res.status(400).json({ error: 'Erro ao atualizar setor' });
  }
};

export const deleteDepartment = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const departmentInfo = await prisma.department.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            users: true,
            sectorVaults: true,
            sharedVaults: true,
          },
        },
      },
    });

    if (!departmentInfo) {
      return res.status(404).json({ error: 'Setor não encontrado.' });
    }

    if (
      departmentInfo._count.users > 0 ||
      departmentInfo._count.sectorVaults > 0 ||
      departmentInfo._count.sharedVaults > 0
    ) {
      return res.status(400).json({
        error: 'O setor está vinculado a usuários ou cofres de senhas e não pode ser excluído.',
      });
    }

    await prisma.department.delete({ where: { id } });
    return res.status(204).send();
  } catch (error) {
    return res.status(500).json({ error: 'Erro ao excluir setor' });
  }
};

export const getBranches = async (req: Request, res: Response) => {
  try {
    const branches = await prisma.branch.findMany({ orderBy: { name: 'asc' } });
    return res.json(branches);
  } catch (error) {
    return res.status(500).json({ error: 'Erro ao buscar filiais' });
  }
};

export const createBranch = async (req: Request, res: Response) => {
  try {
    const { name } = createSchema.parse(req.body);
    const branch = await prisma.branch.create({ data: { name } });
    return res.status(201).json(branch);
  } catch (error) {
    return res.status(400).json({ error: 'Erro ao criar filial' });
  }
};

export const updateBranch = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { name } = updateSchema.parse(req.body);
    const branch = await prisma.branch.update({ where: { id }, data: { name } });
    return res.json(branch);
  } catch (error) {
    return res.status(400).json({ error: 'Erro ao atualizar filial' });
  }
};

export const deleteBranch = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    
    // Checks if the branch is in use
    const branchInfo = await prisma.branch.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            wifis: true,
            ipAddresses: true,
            allocations: true,
            terms: true
          }
        }
      }
    }) as any;

    if (!branchInfo) {
      return res.status(404).json({ error: 'Filial não encontrada' });
    }

    const { _count } = branchInfo;
    const inUse = _count.wifis > 0 || _count.ipAddresses > 0 || _count.allocations > 0 || _count.terms > 0;

    if (inUse) {
      return res.status(400).json({ error: 'A filial está vinculada a um ou mais registros e não pode ser excluída.' });
    }

    await prisma.branch.delete({ where: { id } });
    return res.status(204).send();
  } catch (error) {
    return res.status(500).json({ error: 'Erro ao excluir filial' });
  }
};

// PasswordCategories (Isolamento estrito por cofre, ZERO bypass de Admin)
export const getPasswordCategories = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Não autorizado.' });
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
    return res.status(500).json({ error: 'Erro ao buscar categorias' });
  }
};

export const createPasswordCategory = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Não autorizado.' });
    const { name } = createSchema.parse(req.body);
    const vaultId = typeof req.body?.vaultId === 'string' ? req.body.vaultId.trim() : '';
    if (!vaultId) {
      return res.status(400).json({ error: 'O campo vaultId é obrigatório.' });
    }

    const membership = await prisma.passwordVaultMember.findUnique({
      where: { vaultId_userId: { vaultId, userId: req.user.userId } },
    });
    if (!membership || (membership.role !== 'MANAGER' && membership.role !== 'EDITOR')) {
      return res.status(403).json({ error: 'Acesso negado. Apenas gerentes ou editores do cofre podem criar categorias.' });
    }

    const category = await prisma.passwordCategory.create({
      data: { name, vaultId },
      include: { _count: { select: { passwords: true } } },
    });
    return res.status(201).json(category);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.issues[0]?.message || 'Dados inválidos.' });
    }
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Categoria já cadastrada neste cofre' });
    }
    return res.status(400).json({ error: 'Erro ao criar categoria' });
  }
};

export const updatePasswordCategory = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Não autorizado.' });
    const id = String(req.params.id);
    const { name } = updateSchema.parse(req.body);

    const existing = await prisma.passwordCategory.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: 'Categoria não encontrada' });
    }

    const membership = await prisma.passwordVaultMember.findUnique({
      where: { vaultId_userId: { vaultId: existing.vaultId, userId: req.user.userId } },
    });
    if (!membership || (membership.role !== 'MANAGER' && membership.role !== 'EDITOR')) {
      return res.status(403).json({ error: 'Acesso negado. Apenas gerentes ou editores do cofre podem editar categorias.' });
    }

    const category = await prisma.passwordCategory.update({
      where: { id },
      data: { name },
      include: { _count: { select: { passwords: true } } },
    });
    return res.json(category);
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.issues[0]?.message || 'Dados inválidos.' });
    }
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Categoria já cadastrada neste cofre' });
    }
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Categoria não encontrada' });
    }
    return res.status(400).json({ error: 'Erro ao atualizar categoria' });
  }
};

export const deletePasswordCategory = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Não autorizado.' });
    const id = String(req.params.id);
    const cat = await prisma.passwordCategory.findUnique({
      where: { id },
      include: { _count: { select: { passwords: true } } },
    });

    if (!cat) return res.status(404).json({ error: 'Categoria não encontrada' });

    const membership = await prisma.passwordVaultMember.findUnique({
      where: { vaultId_userId: { vaultId: cat.vaultId, userId: req.user.userId } },
    });
    if (!membership || membership.role !== 'MANAGER') {
      return res.status(403).json({ error: 'Acesso negado. Apenas gerentes do cofre podem excluir categorias.' });
    }

    if (cat._count.passwords > 0) return res.status(400).json({ error: 'Categoria vinculada a senhas' });

    await prisma.passwordCategory.delete({ where: { id } });
    return res.status(204).send();
  } catch (error) {
    return res.status(500).json({ error: 'Erro ao excluir categoria' });
  }
};

// IpTypes
export const getIpTypes = async (req: Request, res: Response) => {
  try {
    const items = await prisma.ipType.findMany({ orderBy: { name: 'asc' } });
    return res.json(items);
  } catch (error) {
    return res.status(500).json({ error: 'Erro ao buscar tipos' });
  }
};

export const createIpType = async (req: Request, res: Response) => {
  try {
    const { name } = createSchema.parse(req.body);
    const item = await prisma.ipType.create({ data: { name } });
    return res.status(201).json(item);
  } catch (error) {
    return res.status(400).json({ error: 'Erro ao criar tipo' });
  }
};

export const updateIpType = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { name } = updateSchema.parse(req.body);
    const item = await prisma.ipType.update({ where: { id }, data: { name } });
    return res.json(item);
  } catch (error) {
    return res.status(400).json({ error: 'Erro ao atualizar tipo' });
  }
};

export const deleteIpType = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const item = await prisma.ipType.findUnique({
      where: { id },
      include: { _count: { select: { ipAddresses: true } } }
    }) as any;

    if (!item) return res.status(404).json({ error: 'Tipo não encontrado' });
    if (item._count.ipAddresses > 0) return res.status(400).json({ error: 'Em uso' });

    await prisma.ipType.delete({ where: { id } });
    return res.status(204).send();
  } catch (error) {
    return res.status(500).json({ error: 'Erro ao excluir' });
  }
};

// InventoryCategories
export const getInventoryCategories = async (req: Request, res: Response) => {
  try {
    const categories = await prisma.inventoryCategory.findMany({ orderBy: { name: 'asc' } });
    return res.json(categories);
  } catch (error) {
    return res.status(500).json({ error: 'Erro' });
  }
};

export const createInventoryCategory = async (req: Request, res: Response) => {
  try {
    const { name } = createSchema.parse(req.body);
    const category = await prisma.inventoryCategory.create({ data: { name } });
    return res.status(201).json(category);
  } catch (error) {
    return res.status(400).json({ error: 'Erro' });
  }
};

export const updateInventoryCategory = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { name } = updateSchema.parse(req.body);
    const category = await prisma.inventoryCategory.update({ where: { id }, data: { name } });
    return res.json(category);
  } catch (error) {
    return res.status(400).json({ error: 'Erro' });
  }
};

export const deleteInventoryCategory = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const cat = await prisma.inventoryCategory.findUnique({
      where: { id },
      include: { _count: { select: { items: true } } }
    }) as any;

    if (!cat) return res.status(404).json({ error: 'Categoria não encontrada' });
    if (cat._count.items > 0) return res.status(400).json({ error: 'Em uso' });

    await prisma.inventoryCategory.delete({ where: { id } });
    return res.status(204).send();
  } catch (error) {
    return res.status(500).json({ error: 'Erro' });
  }
};

// --- Task Priorities SLA ---
export const getTaskPriorities = async (req: Request, res: Response) => {
  try {
    const items = await prisma.taskPrioritySla.findMany({ orderBy: { name: 'asc' } });
    return res.json(items);
  } catch (error) {
    console.error('getTaskPriorities error:', error);
    return res.status(500).json({ error: 'Erro ao buscar prioridades' });
  }
};
export const createTaskPriority = async (req: Request, res: Response) => {
  try {
    const data = priorityCreateSchema.parse(req.body);
    const item = await prisma.taskPrioritySla.create({ data });
    return res.status(201).json(item);
  } catch (error) {
    return res.status(400).json({ error: 'Erro ao criar' });
  }
};
export const updateTaskPriority = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const data = priorityUpdateSchema.parse(req.body);
    const item = await prisma.taskPrioritySla.update({ where: { id }, data });
    return res.json(item);
  } catch (error) {
    return res.status(400).json({ error: 'Erro ao atualizar' });
  }
};
export const deleteTaskPriority = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const item = await prisma.taskPrioritySla.findUnique({
      where: { id },
      include: { _count: { select: { tasks: true } } }
    }) as any;
    if (!item) return res.status(404).json({ error: 'Não encontrado' });
    if (item._count.tasks > 0) return res.status(400).json({ error: 'Prioridade em uso' });
    await prisma.taskPrioritySla.delete({ where: { id } });
    return res.status(204).send();
  } catch (error) {
    return res.status(500).json({ error: 'Erro ao excluir' });
  }
};

// --- Notice Priorities ---
export const getNoticePriorities = async (req: Request, res: Response) => {
  try {
    const items = await prisma.noticePriority.findMany({ orderBy: { name: 'asc' } });
    return res.json(items);
  } catch (error) {
    console.error('getNoticePriorities error:', error);
    return res.status(500).json({ error: 'Erro ao buscar prioridades' });
  }
};
export const createNoticePriority = async (req: Request, res: Response) => {
  try {
    const data = priorityCreateSchema.parse(req.body);
    const item = await prisma.noticePriority.create({ data });
    return res.status(201).json(item);
  } catch (error) {
    return res.status(400).json({ error: 'Erro ao criar' });
  }
};
export const updateNoticePriority = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const data = priorityUpdateSchema.parse(req.body);
    const item = await prisma.noticePriority.update({ where: { id }, data });
    return res.json(item);
  } catch (error) {
    return res.status(400).json({ error: 'Erro ao atualizar' });
  }
};
export const deleteNoticePriority = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const item = await prisma.noticePriority.findUnique({
      where: { id },
      include: { _count: { select: { notices: true } } }
    }) as any;
    if (!item) return res.status(404).json({ error: 'Não encontrado' });
    if (item._count.notices > 0) return res.status(400).json({ error: 'Prioridade em uso' });
    await prisma.noticePriority.delete({ where: { id } });
    return res.status(204).send();
  } catch (error) {
    return res.status(500).json({ error: 'Erro ao excluir' });
  }
};


// ==========================================
// Link Categories
// ==========================================
export const getLinkCategories = async (req: Request, res: Response) => {
  try {
    const data = await prisma.linkCategory.findMany({ orderBy: { name: 'asc' } });
    return res.json(data);
  } catch (error) { console.error('Erro get:', error); return res.status(500).json({ error: 'Erro ao buscar categorias' }); }
};
export const createLinkCategory = async (req: Request, res: Response) => {
  try {
    const { name } = req.body;
    const data = await prisma.linkCategory.create({ data: { name } });
    return res.status(201).json(data);
  } catch (error) { return res.status(500).json({ error: 'Erro ao criar categoria' }); }
};
export const updateLinkCategory = async (req: Request, res: Response) => {
  try {
    const { name } = req.body;
    const data = await prisma.linkCategory.update({ where: { id: String(req.params.id) }, data: { name } });
    return res.json(data);
  } catch (error) { return res.status(500).json({ error: 'Erro ao atualizar categoria' }); }
};
export const deleteLinkCategory = async (req: Request, res: Response) => {
  try {
    await prisma.linkCategory.delete({ where: { id: String(req.params.id) } });
    return res.json({ message: 'Excluído com sucesso' });
  } catch (error) { return res.status(500).json({ error: 'Erro ao excluir categoria' }); }
};

// ==========================================
// File Categories
// ==========================================
export const getFileCategories = async (req: Request, res: Response) => {
  try {
    const data = await prisma.fileCategory.findMany({ orderBy: { name: 'asc' } });
    return res.json(data);
  } catch (error) { console.error('Erro get:', error); return res.status(500).json({ error: 'Erro ao buscar categorias' }); }
};
export const createFileCategory = async (req: Request, res: Response) => {
  try {
    const { name } = req.body;
    const data = await prisma.fileCategory.create({ data: { name } });
    return res.status(201).json(data);
  } catch (error) { return res.status(500).json({ error: 'Erro ao criar categoria' }); }
};
export const updateFileCategory = async (req: Request, res: Response) => {
  try {
    const { name } = req.body;
    const data = await prisma.fileCategory.update({ where: { id: String(req.params.id) }, data: { name } });
    return res.json(data);
  } catch (error) { return res.status(500).json({ error: 'Erro ao atualizar categoria' }); }
};
export const deleteFileCategory = async (req: Request, res: Response) => {
  try {
    await prisma.fileCategory.delete({ where: { id: String(req.params.id) } });
    return res.json({ message: 'Excluído com sucesso' });
  } catch (error) { return res.status(500).json({ error: 'Erro ao excluir categoria' }); }
};

// ==========================================
// Tool Categories
// ==========================================
export const getToolCategories = async (req: Request, res: Response) => {
  try {
    const data = await prisma.toolCategory.findMany({ orderBy: { name: 'asc' } });
    return res.json(data);
  } catch (error) { console.error('Erro get:', error); return res.status(500).json({ error: 'Erro ao buscar categorias' }); }
};
export const createToolCategory = async (req: Request, res: Response) => {
  try {
    const { name } = req.body;
    const data = await prisma.toolCategory.create({ data: { name } });
    return res.status(201).json(data);
  } catch (error) { return res.status(500).json({ error: 'Erro ao criar categoria' }); }
};
export const updateToolCategory = async (req: Request, res: Response) => {
  try {
    const { name } = req.body;
    const data = await prisma.toolCategory.update({ where: { id: String(req.params.id) }, data: { name } });
    return res.json(data);
  } catch (error) { return res.status(500).json({ error: 'Erro ao atualizar categoria' }); }
};
export const deleteToolCategory = async (req: Request, res: Response) => {
  try {
    await prisma.toolCategory.delete({ where: { id: String(req.params.id) } });
    return res.json({ message: 'Excluído com sucesso' });
  } catch (error) { return res.status(500).json({ error: 'Erro ao excluir categoria' }); }
};

// ==========================================
// Contract Categories
// ==========================================
const ensureContractCategoryTable = async () => {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "ContractCategory" (
        "id" TEXT NOT NULL,
        "name" TEXT NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "ContractCategory_pkey" PRIMARY KEY ("id")
    );
    CREATE UNIQUE INDEX IF NOT EXISTS "ContractCategory_name_key" ON "ContractCategory"("name");
  `);
};

const isContractCategoryMissingError = (error: any) => {
  const msg = String(error?.message || '').toLowerCase();
  return (
    error?.code === 'P2021' ||
    msg.includes('contractcategory') ||
    msg.includes('does not exist') ||
    msg.includes('não existe')
  );
};
export const getContractCategories = async (req: Request, res: Response) => {
  try {
    const data = await prisma.contractCategory.findMany({ orderBy: { name: 'asc' } });
    return res.json(data);
  } catch (error: any) {
    if (isContractCategoryMissingError(error)) {
      try {
        await ensureContractCategoryTable();
        const data = await prisma.contractCategory.findMany({ orderBy: { name: 'asc' } });
        return res.json(data);
      } catch (retryError: any) {
        console.error('Detalhe interno:', retryError);
        return res.status(500).json({ error: 'Erro ao processar categoria de contrato' });
      }
    }
    console.error('Detalhe interno:', error);
    return res.status(500).json({ error: 'Erro ao processar categoria de contrato' });
  }
};

export const createContractCategory = async (req: Request, res: Response) => {
  try {
    const { name } = req.body;
    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'O nome é obrigatório' });
    }
    if (name.trim().length > 100) return res.status(400).json({ error: 'O nome deve ter no máximo 100 caracteres' });
    const data = await prisma.contractCategory.create({ data: { name: name.trim() } });
    return res.status(201).json(data);
  } catch (error: any) {
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Categoria já cadastrada' });
    }
    if (isContractCategoryMissingError(error)) {
      try {
        await ensureContractCategoryTable();
        const { name } = req.body;
        const data = await prisma.contractCategory.create({ data: { name: name.trim() } });
        return res.status(201).json(data);
      } catch (retryError: any) {
        if (retryError.code === 'P2002') {
          return res.status(400).json({ error: 'Categoria já cadastrada' });
        }
        console.error('Detalhe interno:', retryError);
        return res.status(500).json({ error: 'Erro ao processar categoria de contrato' });
      }
    }
    console.error('Detalhe interno:', error);
    return res.status(500).json({ error: 'Erro ao processar categoria de contrato' });
  }
};

export const updateContractCategory = async (req: Request, res: Response) => {
  try {
    const { name } = req.body;
    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'O nome é obrigatório' });
    }
    if (name.trim().length > 100) return res.status(400).json({ error: 'O nome deve ter no máximo 100 caracteres' });
    const data = await prisma.contractCategory.update({ where: { id: String(req.params.id) }, data: { name: name.trim() } });
    return res.json(data);
  } catch (error: any) {
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Categoria já cadastrada' });
    }
    if (isContractCategoryMissingError(error)) {
      try {
        await ensureContractCategoryTable();
        const { name } = req.body;
        const data = await prisma.contractCategory.update({ where: { id: String(req.params.id) }, data: { name: name.trim() } });
        return res.json(data);
      } catch (retryError: any) {
        if (retryError.code === 'P2002') {
          return res.status(400).json({ error: 'Categoria já cadastrada' });
        }
        console.error('Detalhe interno:', retryError);
        return res.status(500).json({ error: 'Erro ao processar categoria de contrato' });
      }
    }
    console.error('Detalhe interno:', error);
    return res.status(500).json({ error: 'Erro ao processar categoria de contrato' });
  }
};

export const deleteContractCategory = async (req: Request, res: Response) => {
  try {
    await prisma.contractCategory.delete({ where: { id: String(req.params.id) } });
    return res.json({ message: 'Excluído com sucesso' });
  } catch (error: any) {
    if (isContractCategoryMissingError(error)) {
      try {
        await ensureContractCategoryTable();
        await prisma.contractCategory.delete({ where: { id: String(req.params.id) } });
        return res.json({ message: 'Excluído com sucesso' });
      } catch (retryError: any) {
        console.error('Detalhe interno:', retryError);
        return res.status(500).json({ error: 'Erro ao processar categoria de contrato' });
      }
    }
    console.error('Detalhe interno:', error);
    return res.status(500).json({ error: 'Erro ao processar categoria de contrato' });
  }
};

// ==========================================
// Knowledge Categories (CRUD admin)
// ==========================================
export const getKnowledgeCategories = async (req: Request, res: Response) => {
  try {
    const data = await prisma.knowledgeCategory.findMany({ orderBy: { name: 'asc' } });
    return res.json(data);
  } catch (error) { console.error('Erro get:', error); return res.status(500).json({ error: 'Erro ao buscar categorias' }); }
};
export const createKnowledgeCategory = async (req: Request, res: Response) => {
  try {
    const { name } = req.body;
    const data = await prisma.knowledgeCategory.create({ data: { name } });
    return res.status(201).json(data);
  } catch (error) { return res.status(500).json({ error: 'Erro ao criar categoria' }); }
};
export const updateKnowledgeCategory = async (req: Request, res: Response) => {
  try {
    const { name } = req.body;
    const data = await prisma.knowledgeCategory.update({ where: { id: String(req.params.id) }, data: { name } });
    return res.json(data);
  } catch (error) { return res.status(500).json({ error: 'Erro ao atualizar categoria' }); }
};
export const deleteKnowledgeCategory = async (req: Request, res: Response) => {
  try {
    await prisma.knowledgeCategory.delete({ where: { id: String(req.params.id) } });
    return res.json({ message: 'Excluído com sucesso' });
  } catch (error) { return res.status(500).json({ error: 'Erro ao excluir categoria' }); }
};
