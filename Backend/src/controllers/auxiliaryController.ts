import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { z } from 'zod';

const createSchema = z.object({
  name: z.string().min(1, 'O nome é obrigatório'),
});

const updateSchema = z.object({
  name: z.string().min(1, 'O nome é obrigatório'),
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
    const { id } = req.params;
    const { name } = updateSchema.parse(req.body);
    const branch = await prisma.branch.update({ where: { id }, data: { name } });
    return res.json(branch);
  } catch (error) {
    return res.status(400).json({ error: 'Erro ao atualizar filial' });
  }
};

export const deleteBranch = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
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
    });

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
    const { id } = req.params;
    const { name } = updateSchema.parse(req.body);
    const category = await prisma.passwordCategory.update({ where: { id }, data: { name } });
    return res.json(category);
  } catch (error) {
    return res.status(400).json({ error: 'Erro ao atualizar categoria' });
  }
};

export const deletePasswordCategory = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const cat = await prisma.passwordCategory.findUnique({
      where: { id },
      include: { _count: { select: { passwords: true } } }
    });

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
    const { id } = req.params;
    const { name } = updateSchema.parse(req.body);
    const item = await prisma.ipType.update({ where: { id }, data: { name } });
    return res.json(item);
  } catch (error) {
    return res.status(400).json({ error: 'Erro ao atualizar tipo' });
  }
};

export const deleteIpType = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const item = await prisma.ipType.findUnique({
      where: { id },
      include: { _count: { select: { ipAddresses: true } } }
    });

    if (!item) return res.status(404).json({ error: 'Não encontrado' });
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
    const { id } = req.params;
    const { name } = updateSchema.parse(req.body);
    const category = await prisma.inventoryCategory.update({ where: { id }, data: { name } });
    return res.json(category);
  } catch (error) {
    return res.status(400).json({ error: 'Erro' });
  }
};

export const deleteInventoryCategory = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const cat = await prisma.inventoryCategory.findUnique({
      where: { id },
      include: { _count: { select: { items: true } } }
    });

    if (!cat) return res.status(404).json({ error: 'Não encontrado' });
    if (cat._count.items > 0) return res.status(400).json({ error: 'Em uso' });

    await prisma.inventoryCategory.delete({ where: { id } });
    return res.status(204).send();
  } catch (error) {
    return res.status(500).json({ error: 'Erro' });
  }
};
