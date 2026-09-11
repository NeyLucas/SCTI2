import { Request, Response } from 'express';
import { prisma } from '../server';
import { recalculateAllInventory } from '../utils/inventoryHelper';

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
    await recalculateAllInventory();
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
    const { name, description, categoryId, qtyAvailable, qtyInUse, qtyDefective } = req.body;
    if (!name) return res.status(400).json({ error: 'Name is required' });

    const total = (Number(qtyAvailable) || 0) + (Number(qtyInUse) || 0) + (Number(qtyDefective) || 0);

    const newItem = await prisma.inventoryItem.create({
      data: {
        name,
        description,
        categoryId: categoryId || null,
        qtyTotal: total,
        qtyAvailable: Number(qtyAvailable) || 0,
        qtyInUse: Number(qtyInUse) || 0,
        qtyDefective: Number(qtyDefective) || 0,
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
    const { name, description, categoryId, qtyAvailable, qtyInUse, qtyDefective } = req.body;

    const total = (Number(qtyAvailable) || 0) + (Number(qtyInUse) || 0) + (Number(qtyDefective) || 0);

    const updatedItem = await prisma.inventoryItem.update({
      where: { id },
      data: {
        name,
        description,
        categoryId: categoryId || null,
        qtyTotal: total,
        qtyAvailable: Number(qtyAvailable) || 0,
        qtyInUse: Number(qtyInUse) || 0,
        qtyDefective: Number(qtyDefective) || 0,
      },
      include: { category: true }
    });
    res.json(updatedItem);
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

// ==============================
// TRANSACTIONS (LANÇAMENTO RÁPIDO E LOTE)
// ==============================

export const createInventoryTransaction = async (req: Request, res: Response) => {
  try {
    const { itemId, type, quantity, reason, isDefective = false, isTransfer = false } = req.body;
    const userId = (req as any).user.userId;

    if (!itemId || !type || quantity === undefined) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    if (quantity <= 0) {
      return res.status(400).json({ error: 'Quantity must be positive' });
    }

    // Busca o item para validar o saldo
    const item = await prisma.inventoryItem.findUnique({ where: { id: itemId } });
    if (!item) return res.status(404).json({ error: 'Item not found' });

    if (type === 'OUT') {
      if (isDefective && item.qtyDefective < quantity) {
        return res.status(400).json({ error: 'Quantidade de itens com avaria insuficiente' });
      }
      if (!isDefective && item.qtyAvailable < quantity) {
        return res.status(400).json({ error: 'Quantidade disponível insuficiente' });
      }
    } else if (type === 'IN' && isTransfer) {
      if (item.qtyInUse < quantity) {
         return res.status(400).json({ error: 'Quantidade em uso insuficiente para devolução' });
      }
    }

    // Cria a transação e atualiza o saldo usando uma transaction do Prisma
    const result = await prisma.$transaction(async (tx) => {
      const transaction = await tx.inventoryTransaction.create({
        data: {
          itemId,
          userId,
          type,
          quantity,
          reason,
          isDefective,
          isTransfer
        },
        include: { item: true, user: { select: { id: true, name: true, avatar: true } } }
      });

      let qtyTotalChange = 0;
      let qtyAvailableChange = 0;
      let qtyDefectiveChange = 0;
      let qtyInUseChange = 0;

      if (type === 'IN') {
        if (isTransfer) {
          qtyInUseChange = -quantity;
          if (isDefective) {
            qtyDefectiveChange = quantity;
          } else {
            qtyAvailableChange = quantity;
          }
        } else {
          qtyTotalChange = quantity;
          if (isDefective) {
            qtyDefectiveChange = quantity;
          } else {
            qtyAvailableChange = quantity;
          }
        }
      } else { // OUT
        if (isTransfer) {
          qtyInUseChange = quantity;
          if (isDefective) {
             qtyDefectiveChange = -quantity;
          } else {
             qtyAvailableChange = -quantity;
          }
        } else {
          qtyTotalChange = -quantity;
          if (isDefective) {
             qtyDefectiveChange = -quantity;
          } else {
             qtyAvailableChange = -quantity;
          }
        }
      }

      await tx.inventoryItem.update({
        where: { id: itemId },
        data: {
          qtyTotal: { increment: qtyTotalChange },
          qtyAvailable: { increment: qtyAvailableChange },
          qtyDefective: { increment: qtyDefectiveChange },
          qtyInUse: { increment: qtyInUseChange }
        }
      });

      return transaction;
    });

    res.status(201).json(result);
  } catch (error) {
    console.error('Error creating transaction:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createBatchTransactions = async (req: Request, res: Response) => {
  try {
    const { transactions, reason } = req.body;
    const userId = (req as any).user.userId;

    if (!Array.isArray(transactions) || transactions.length === 0) {
      return res.status(400).json({ error: 'Transactions array is required' });
    }

    // Usa um ID de lote único para agrupar
    const batchId = crypto.randomUUID();

    const result = await prisma.$transaction(async (tx) => {
      const createdTransactions = [];

      for (const t of transactions) {
        const { itemId, type, quantity, isDefective = false, isTransfer = false } = t;

        if (quantity <= 0) throw new Error(`Invalid quantity for item ${itemId}`);

        const item = await tx.inventoryItem.findUnique({ where: { id: itemId } });
        if (!item) throw new Error(`Item ${itemId} not found`);

        if (type === 'OUT') {
          if (isDefective && item.qtyDefective < quantity) {
            throw new Error(`Quantidade de itens com avaria insuficiente para ${item.name}`);
          }
          if (!isDefective && item.qtyAvailable < quantity) {
            throw new Error(`Quantidade disponível insuficiente para ${item.name}`);
          }
        } else if (type === 'IN' && isTransfer) {
          if (item.qtyInUse < quantity) {
             throw new Error(`Quantidade em uso insuficiente para devolução de ${item.name}`);
          }
        }

        const transaction = await tx.inventoryTransaction.create({
          data: {
            itemId,
            userId,
            type,
            quantity,
            reason: reason || t.reason,
            batchId,
            isDefective,
            isTransfer
          }
        });

        let qtyTotalChange = 0;
        let qtyAvailableChange = 0;
        let qtyDefectiveChange = 0;
        let qtyInUseChange = 0;

        if (type === 'IN') {
          if (isTransfer) {
            qtyInUseChange = -quantity;
            if (isDefective) {
              qtyDefectiveChange = quantity;
            } else {
              qtyAvailableChange = quantity;
            }
          } else {
            qtyTotalChange = quantity;
            if (isDefective) {
              qtyDefectiveChange = quantity;
            } else {
              qtyAvailableChange = quantity;
            }
          }
        } else { // OUT
          if (isTransfer) {
            qtyInUseChange = quantity;
            if (isDefective) {
               qtyDefectiveChange = -quantity;
            } else {
               qtyAvailableChange = -quantity;
            }
          } else {
            qtyTotalChange = -quantity;
            if (isDefective) {
               qtyDefectiveChange = -quantity;
            } else {
               qtyAvailableChange = -quantity;
            }
          }
        }

        await tx.inventoryItem.update({
          where: { id: itemId },
          data: {
            qtyTotal: { increment: qtyTotalChange },
            qtyAvailable: { increment: qtyAvailableChange },
            qtyDefective: { increment: qtyDefectiveChange },
            qtyInUse: { increment: qtyInUseChange }
          }
        });

        createdTransactions.push(transaction);
      }

      return createdTransactions;
    });

    res.status(201).json({ success: true, batchId, transactions: result });
  } catch (error: any) {
    console.error('Error creating batch transactions:', error);
    res.status(400).json({ error: error.message || 'Error processing batch' });
  }
};
