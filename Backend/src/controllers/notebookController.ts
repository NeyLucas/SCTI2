import { Request, Response } from 'express';
import { prisma } from '../server';
import { 
  handleDeviceInventoryOnCreate, 
  handleDeviceInventoryOnDelete, 
  handleDeviceInventoryOnUpdate,
  recalculateComputerInventory 
} from '../utils/inventoryHelper';

export const getNotebooks = async (req: Request, res: Response) => {
  try {
    const notebooks = await prisma.notebook.findMany({
      include: { branch: true },
      orderBy: { name: 'asc' }
    });

    res.json(notebooks);
  } catch (error) {
    console.error('Error fetching notebooks:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createNotebook = async (req: Request, res: Response) => {
  try {
    const { name, type, userName, branchId, isDefective, notes } = req.body;

    if (!name || !userName || !branchId) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const newNotebook = await prisma.notebook.create({
      data: {
        name,
        type: type || 'NOTEBOOK',
        userName,
        branchId,
        isDefective: isDefective || false,
        notes: notes || null
      },
      include: { branch: true }
    });

    const categoryKey = newNotebook.type === 'NOTEBOOK' ? 'INVENTORY_CATEGORY_NOTEBOOK' : 'INVENTORY_CATEGORY_PC';
    await handleDeviceInventoryOnCreate(categoryKey, name, isDefective || false);
    await recalculateComputerInventory(newNotebook.type as 'NOTEBOOK' | 'PC');

    res.status(201).json(newNotebook);
  } catch (error) {
    console.error('Error creating notebook:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateNotebook = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { name, type, userName, branchId, isDefective, notes } = req.body;

    const oldNotebook = await prisma.notebook.findUnique({ where: { id } });
    if (!oldNotebook) return res.status(404).json({ error: 'Not found' });

    const dataToUpdate: any = { name, userName, branchId, isDefective, notes };
    if (type) dataToUpdate.type = type;

    const updated = await prisma.notebook.update({
      where: { id },
      data: dataToUpdate,
      include: { branch: true }
    });

    const oldCategoryKey = oldNotebook.type === 'NOTEBOOK' ? 'INVENTORY_CATEGORY_NOTEBOOK' : 'INVENTORY_CATEGORY_PC';
    const newCategoryKey = updated.type === 'NOTEBOOK' ? 'INVENTORY_CATEGORY_NOTEBOOK' : 'INVENTORY_CATEGORY_PC';
    
    // If the type changed, it's safer to just trigger a full recalculation rather than a complex transition
    if (oldNotebook.type !== updated.type) {
      await recalculateComputerInventory('NOTEBOOK');
      await recalculateComputerInventory('PC');
    } else {
      await handleDeviceInventoryOnUpdate(oldCategoryKey, oldNotebook.name, name, oldNotebook.isDefective, isDefective || false);
      await recalculateComputerInventory(updated.type as 'NOTEBOOK' | 'PC');
    }

    res.json(updated);
  } catch (error) {
    console.error('Error updating notebook:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const deleteNotebook = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const returnWithDefect = req.query.returnWithDefect !== undefined ? req.query.returnWithDefect === 'true' : undefined;

    const notebook = await prisma.notebook.findUnique({ where: { id } });
    if (!notebook) return res.status(404).json({ error: 'Not found' });

    await prisma.notebook.delete({
      where: { id }
    });

    const isDefectiveOnReturn = returnWithDefect !== undefined ? returnWithDefect : notebook.isDefective;
    const categoryKey = notebook.type === 'NOTEBOOK' ? 'INVENTORY_CATEGORY_NOTEBOOK' : 'INVENTORY_CATEGORY_PC';
    await handleDeviceInventoryOnDelete(categoryKey, notebook.name, isDefectiveOnReturn);
    await recalculateComputerInventory(notebook.type as 'NOTEBOOK' | 'PC');

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting notebook:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
