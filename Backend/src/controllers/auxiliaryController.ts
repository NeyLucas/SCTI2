import { Request, Response } from 'express';
import { prisma } from '../server';
import { z } from 'zod';

const createSchema = z.object({
  name: z.string().min(1, 'O nome é obrigatório'),
});

const updateSchema = z.object({
  name: z.string().min(1, 'O nome é obrigatório'),
});

const priorityCreateSchema = z.object({
  name: z.string().min(1, 'O nome é obrigatório'),
  color: z.string().min(4, 'A cor é obrigatória'),
});

const priorityUpdateSchema = z.object({
  name: z.string().min(1, 'O nome é obrigatório'),
  color: z.string().min(4, 'A cor é obrigatória'),
});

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
            mobileDevices: true,
            dataCollectors: true,
            notebooks: true
          }
        }
      }
    }) as any;

    if (!branchInfo) {
      return res.status(404).json({ error: 'Filial não encontrada' });
    }

    const { _count } = branchInfo;
    const inUse = _count.wifis > 0 || _count.ipAddresses > 0 || _count.mobileDevices > 0 || _count.dataCollectors > 0 || _count.notebooks > 0;

    if (inUse) {
      return res.status(400).json({ error: 'A filial está vinculada a um ou mais registros e não pode ser excluída.' });
    }

    await prisma.branch.delete({ where: { id } });
    return res.status(204).send();
  } catch (error) {
    return res.status(500).json({ error: 'Erro ao excluir filial' });
  }
};

// PasswordCategories
export const getPasswordCategories = async (req: Request, res: Response) => {
  try {
    const categories = await prisma.passwordCategory.findMany({ orderBy: { name: 'asc' } });
    return res.json(categories);
  } catch (error) {
    return res.status(500).json({ error: 'Erro ao buscar categorias' });
  }
};

export const createPasswordCategory = async (req: Request, res: Response) => {
  try {
    const { name } = createSchema.parse(req.body);
    const category = await prisma.passwordCategory.create({ data: { name } });
    return res.status(201).json(category);
  } catch (error) {
    return res.status(400).json({ error: 'Erro ao criar categoria' });
  }
};

export const updatePasswordCategory = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { name } = updateSchema.parse(req.body);
    const category = await prisma.passwordCategory.update({ where: { id }, data: { name } });
    return res.json(category);
  } catch (error) {
    return res.status(400).json({ error: 'Erro ao atualizar categoria' });
  }
};

export const deletePasswordCategory = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const cat = await prisma.passwordCategory.findUnique({
      where: { id },
      include: { _count: { select: { passwords: true } } }
    }) as any;

    if (!cat) return res.status(404).json({ error: 'Categoria não encontrada' });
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
    return res.status(500).json({ error: 'Erro ao buscar: ' + String(error) });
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
    return res.status(500).json({ error: 'Erro ao buscar: ' + String(error) });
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
