import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// ==============================
// CATEGORIES
// ==============================

export const getInventoryCategories = async (req: Request, res: Response) => {
  try {
    const categories = await prisma.inventoryCategory.findMany({
      orderBy: { name: 'asc' }
    });
    res.json(categories);
  } catch (error) {
    console.error('Error fetching inventory categories:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createInventoryCategory = async (req: Request, res: Response) => {
  try {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: 'Name is required' });

    const newCategory = await prisma.inventoryCategory.create({
      data: { name }
    });
    res.status(201).json(newCategory);
  } catch (error) {
    console.error('Error creating inventory category:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateInventoryCategory = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: 'Name is required' });

    const updated = await prisma.inventoryCategory.update({
      where: { id },
      data: { name }
    });
    res.json(updated);
  } catch (error) {
    console.error('Error updating inventory category:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const deleteInventoryCategory = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    await prisma.inventoryCategory.delete({
      where: { id }
    });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting inventory category:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// ==============================
// ITEMS
// ==============================

export const getInventoryItems = async (req: Request, res: Response) => {
  try {
    const items = await prisma.inventoryItem.findMany({
      include: { category: true },
      orderBy: { name: 'asc' }
    });
    res.json(items);
  } catch (error) {
    console.error('Error fetching inventory items:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createInventoryItem = async (req: Request, res: Response) => {
  try {
    const { name, description, qtyTotal, qtyInUse, qtyDefective, categoryId } = req.body;
    
    if (!name || !categoryId) {
      return res.status(400).json({ error: 'Name and categoryId are required' });
    }

    const t = Number(qtyTotal) || 0;
    const u = Number(qtyInUse) || 0;
    const d = Number(qtyDefective) || 0;
    const available = Math.max(0, t - u - d);

    const newItem = await prisma.inventoryItem.create({
      data: {
        name,
        description,
        categoryId,
        qtyTotal: t,
        qtyInUse: u,
        qtyDefective: d,
        qtyAvailable: available
      },
      include: { category: true }
    });
    res.status(201).json(newItem);
  } catch (error) {
    console.error('Error creating inventory item:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateInventoryItem = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { name, description, qtyTotal, qtyInUse, qtyDefective, categoryId } = req.body;
    
    const t = Number(qtyTotal) || 0;
    const u = Number(qtyInUse) || 0;
    const d = Number(qtyDefective) || 0;
    const available = Math.max(0, t - u - d);

    const updated = await prisma.inventoryItem.update({
      where: { id },
      data: {
        name,
        description,
        categoryId,
        qtyTotal: t,
        qtyInUse: u,
        qtyDefective: d,
        qtyAvailable: available
      },
      include: { category: true }
    });
    res.json(updated);
  } catch (error) {
    console.error('Error updating inventory item:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const deleteInventoryItem = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    await prisma.inventoryItem.delete({
      where: { id }
    });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting inventory item:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
