import { Request, Response } from 'express';
import { prisma } from '../server';
import { recalculateAllInventory } from '../utils/inventoryHelper';
import { generateAuthCode } from './termController';
import { parseLocalDate } from '../utils/dateHelper';
import { isValidCpf, isValidEmail, isValidPhone, isValidInteger } from '../utils/validators';
import { encrypt, decrypt } from '../utils/cryptoUtils';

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
    if (!name || !name.trim()) return res.status(400).json({ error: 'O nome da categoria é obrigatório' });

    const newCategory = await prisma.inventoryCategory.create({
      data: { name: name.trim() }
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
    if (!name || !name.trim()) return res.status(400).json({ error: 'O nome da categoria é obrigatório' });

    const updated = await prisma.inventoryCategory.update({
      where: { id },
      data: { name: name.trim() }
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
    if (!name || !name.trim()) return res.status(400).json({ error: 'O nome do item é obrigatório' });

    const qAvail = Number(qtyAvailable ?? 0);
    const qUse = Number(qtyInUse ?? 0);
    const qDef = Number(qtyDefective ?? 0);

    if (!isValidInteger(qAvail, 0) || !isValidInteger(qUse, 0) || !isValidInteger(qDef, 0)) {
      return res.status(400).json({ error: 'As quantidades devem ser números inteiros maiores ou iguais a zero.' });
    }

    const total = qAvail + qUse + qDef;

    const newItem = await prisma.inventoryItem.create({
      data: {
        name: name.trim(),
        description: description?.trim() || null,
        categoryId: categoryId || null,
        qtyTotal: total,
        qtyAvailable: qAvail,
        qtyInUse: qUse,
        qtyDefective: qDef,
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

    if (!name || !name.trim()) return res.status(400).json({ error: 'O nome do item é obrigatório' });

    const qAvail = Number(qtyAvailable ?? 0);
    const qUse = Number(qtyInUse ?? 0);
    const qDef = Number(qtyDefective ?? 0);

    if (!isValidInteger(qAvail, 0) || !isValidInteger(qUse, 0) || !isValidInteger(qDef, 0)) {
      return res.status(400).json({ error: 'As quantidades devem ser números inteiros maiores ou iguais a zero.' });
    }

    const total = qAvail + qUse + qDef;

    const updatedItem = await prisma.inventoryItem.update({
      where: { id },
      data: {
        name: name.trim(),
        description: description?.trim() || null,
        categoryId: categoryId || null,
        qtyTotal: total,
        qtyAvailable: qAvail,
        qtyInUse: qUse,
        qtyDefective: qDef,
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
    const { 
      itemId, 
      type, 
      quantity, 
      reason, 
      isDefective = false, 
      isTransfer = false,
      recipient,
      branchId,
      checkoutDate,
      termData,
      allocationType,
      rca,
      phoneNumber,
      deviceEmail,
      devicePassword,
      remoteUser
    } = req.body;
    const userId = (req as any).user.userId;

    if (!itemId || !type || quantity === undefined) {
      return res.status(400).json({ error: 'Campos obrigatórios ausentes.' });
    }

    const numQty = Number(quantity);
    if (!isValidInteger(numQty, 1)) {
      return res.status(400).json({ error: 'A quantidade deve ser um número inteiro positivo maior que zero.' });
    }

    if (termData && termData.generateTerm) {
      if (!termData.cpf || !isValidCpf(termData.cpf)) {
        return res.status(400).json({ error: 'O CPF do colaborador informado é inválido.' });
      }
      if (!termData.email || !isValidEmail(termData.email)) {
        return res.status(400).json({ error: 'O e-mail do colaborador informado é inválido.' });
      }
      if (!termData.phone || !isValidPhone(termData.phone)) {
        return res.status(400).json({ error: 'O telefone do colaborador informado é inválido.' });
      }
      if (termData.deviceEmail && !isValidEmail(termData.deviceEmail)) {
        return res.status(400).json({ error: 'O e-mail do aparelho informado é inválido.' });
      }
      if (termData.chipNumber && !isValidPhone(termData.chipNumber)) {
        return res.status(400).json({ error: 'O número de linha/chip informado é inválido.' });
      }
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

      // Se for saída marcada para "Em Uso" e houver destinatário informado, registra alocação
      let allocation = null;
      let createdTerm = null;
      if (type === 'OUT' && isTransfer && recipient && recipient.trim()) {
        const encryptedPassword = devicePassword && devicePassword.trim() ? encrypt(devicePassword.trim()) : null;

        allocation = await tx.inventoryAllocation.create({
          data: {
            itemId,
            userId,
            quantity,
            recipient: recipient.trim(),
            branchId: branchId || null,
            checkoutDate: parseLocalDate(checkoutDate),
            notes: reason || null,
            isDefective,
            status: 'IN_USE',
            allocationType: allocationType || 'OUTROS',
            rca: rca?.trim() || null,
            phoneNumber: phoneNumber?.trim() || null,
            deviceEmail: deviceEmail?.trim() || null,
            devicePassword: encryptedPassword,
            remoteUser: remoteUser?.trim() || null,
          }
        });

        // Cria Termo de Responsabilidade se solicitado
        if (termData && termData.generateTerm) {
          if (!branchId || branchId === 'none') {
            throw new Error('A filial é obrigatória para emissão do Termo de Responsabilidade.');
          }
          const authCode = generateAuthCode();
          const cleanCpf = String(termData.cpf || '').replace(/\D/g, '');
          const currentItem = await tx.inventoryItem.findUnique({ where: { id: itemId }, include: { category: true } });

          createdTerm = await tx.responsibilityTerm.create({
            data: {
              authCode,
              category: currentItem?.category?.name || 'INVENTARIO',
              recipientName: recipient.trim(),
              recipientCpf: cleanCpf,
              recipientRole: termData.role?.trim() || null,
              recipientSector: termData.sector?.trim() || null,
              recipientEmail: termData.email?.trim() || null,
              recipientPhone: termData.phone?.trim() || null,
              deviceName: currentItem?.name || 'Equipamento de Inventário',
              serialOrImei: termData.serialOrImei?.trim() || 'N/A',
              deviceValue: termData.deviceValue ? Number(termData.deviceValue) : null,
              chipNumber: phoneNumber?.trim() || termData.chipNumber?.trim() || null,
              deviceEmail: deviceEmail?.trim() || termData.deviceEmail?.trim() || null,
              accessories: Array.isArray(termData.accessories) ? termData.accessories : [],
              deliveryCondition: termData.deliveryCondition?.trim() || 'Bom estado',
              deliveryDate: parseLocalDate(checkoutDate),
              expectedReturnDate: termData.expectedReturnDate ? parseLocalDate(termData.expectedReturnDate) : null,
              notes: termData.notes?.trim() || reason?.trim() || null,
              quantity: allocation.quantity,
              branchId: branchId || allocation.branchId,
              technicianId: userId,
              allocationId: allocation.id,
              status: 'ACTIVE',
            },
            include: {
              branch: true,
              technician: {
                select: { id: true, name: true, email: true, role: true }
              }
            }
          });
        }
      }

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

      return { transaction, allocation, term: createdTerm };
    });

    res.status(201).json(result);
  } catch (error) {
    console.error('Error creating transaction:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createBatchTransactions = async (req: Request, res: Response) => {
  try {
    const { transactions, reason, recipient, branchId, checkoutDate } = req.body;
    const userId = (req as any).user.userId;

    if (!Array.isArray(transactions) || transactions.length === 0) {
      return res.status(400).json({ error: 'Transactions array is required' });
    }

    // Usa um ID de lote único para agrupar
    const batchId = crypto.randomUUID();

    const result = await prisma.$transaction(async (tx) => {
      const createdTransactions = [];
      const createdAllocations = [];

      for (const t of transactions) {
        const { itemId, type, quantity, isDefective = false, isTransfer = false } = t;
        const itemRecipient = (t.recipient || recipient || '').trim();
        const itemBranchId = t.branchId || branchId || null;
        const itemCheckoutDate = t.checkoutDate || checkoutDate;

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

        // Se for saída marcada para "Em Uso" e tiver destinatário, cria alocação
        if (type === 'OUT' && isTransfer && itemRecipient) {
          const encryptedPassword = t.devicePassword && t.devicePassword.trim() ? encrypt(t.devicePassword.trim()) : null;

          const allocation = await tx.inventoryAllocation.create({
            data: {
              itemId,
              userId,
              quantity,
              recipient: itemRecipient,
              branchId: itemBranchId,
              checkoutDate: parseLocalDate(itemCheckoutDate),
              notes: t.reason || reason || null,
              isDefective,
              status: 'IN_USE',
              allocationType: t.allocationType || 'OUTROS',
              rca: t.rca?.trim() || null,
              phoneNumber: t.phoneNumber?.trim() || null,
              deviceEmail: t.deviceEmail?.trim() || null,
              devicePassword: encryptedPassword,
              remoteUser: t.remoteUser?.trim() || null,
            }
          });
          createdAllocations.push(allocation);
        }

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

      return { transactions: createdTransactions, allocations: createdAllocations };
    });

    res.status(201).json({ success: true, batchId, ...result });
  } catch (error: any) {
    console.error('Error creating batch transactions:', error);
    res.status(400).json({ error: error.message || 'Error processing batch' });
  }
};

// ==============================
// ALOCAÇÕES / SAÍDAS COM CUSTÓDIA
// ==============================

export const getInventoryAllocations = async (req: Request, res: Response) => {
  try {
    const { status, itemId, branchId, search } = req.query;

    const where: any = {};

    if (status && typeof status === 'string' && status !== 'ALL') {
      if (status === 'IN_USE') {
        where.status = { in: ['IN_USE', 'PARTIALLY_RETURNED'] };
      } else {
        where.status = status; // 'RETURNED'
      }
    }

    if (itemId && typeof itemId === 'string') {
      where.itemId = itemId;
    }

    if (branchId && typeof branchId === 'string' && branchId !== 'ALL') {
      where.branchId = branchId;
    }

    if (search && typeof search === 'string' && search.trim()) {
      const term = search.trim();
      where.OR = [
        { recipient: { contains: term, mode: 'insensitive' } },
        { notes: { contains: term, mode: 'insensitive' } },
        { item: { name: { contains: term, mode: 'insensitive' } } }
      ];
    }

    const allocations = await prisma.inventoryAllocation.findMany({
      where,
      include: {
        item: {
          select: {
            id: true,
            name: true,
            category: { select: { id: true, name: true } }
          }
        },
        branch: {
          select: { id: true, name: true }
        },
        term: {
          include: {
            branch: { select: { id: true, name: true } },
            technician: { select: { id: true, name: true, email: true, role: true } }
          }
        },
        user: {
          select: { id: true, name: true, avatar: true }
        },
        returnedByUser: {
          select: { id: true, name: true, avatar: true }
        }
      },
      orderBy: [
        { status: 'asc' }, // IN_USE primeiro
        { checkoutDate: 'desc' }
      ]
    });

    const formattedAllocations = allocations.map(a => ({
      ...a,
      devicePassword: a.devicePassword ? decrypt(a.devicePassword) : null
    }));

    res.json(formattedAllocations);
  } catch (error) {
    console.error('Error fetching inventory allocations:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateInventoryAllocation = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const {
      recipient,
      branchId,
      notes,
      rca,
      phoneNumber,
      deviceEmail,
      devicePassword,
      remoteUser,
      allocationType,
      serialOrImei,
      recipientCpf,
      recipientRole,
      recipientSector,
      recipientEmail,
      recipientPhone,
      deliveryCondition,
      expectedReturnDate,
      deviceValue,
    } = req.body;

    const existing = await prisma.inventoryAllocation.findUnique({
      where: { id },
      include: { term: true }
    });

    if (!existing) {
      return res.status(404).json({ error: 'Alocação não encontrada' });
    }

    const dataToUpdate: any = {};
    if (recipient !== undefined) dataToUpdate.recipient = recipient.trim();
    if (branchId !== undefined) dataToUpdate.branchId = (branchId && branchId !== 'none') ? branchId : null;
    if (notes !== undefined) dataToUpdate.notes = notes?.trim() || null;
    if (rca !== undefined) dataToUpdate.rca = rca?.trim() || null;
    if (phoneNumber !== undefined) dataToUpdate.phoneNumber = phoneNumber?.trim() || null;
    if (deviceEmail !== undefined) dataToUpdate.deviceEmail = deviceEmail?.trim() || null;
    if (remoteUser !== undefined) dataToUpdate.remoteUser = remoteUser?.trim() || null;
    if (allocationType !== undefined) dataToUpdate.allocationType = allocationType;

    if (devicePassword !== undefined) {
      if (devicePassword && devicePassword.trim()) {
        dataToUpdate.devicePassword = encrypt(devicePassword.trim());
      } else {
        dataToUpdate.devicePassword = null;
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      // Se tiver termo vinculado, atualiza também os dados correspondentes no ResponsibilityTerm
      if (existing.term) {
        const termDataToUpdate: any = {};
        if (recipient !== undefined) termDataToUpdate.recipientName = recipient.trim();
        if (branchId && branchId !== 'none') termDataToUpdate.branchId = branchId;
        if (phoneNumber !== undefined) termDataToUpdate.chipNumber = phoneNumber?.trim() || null;
        if (deviceEmail !== undefined) termDataToUpdate.deviceEmail = deviceEmail?.trim() || null;
        if (notes !== undefined) termDataToUpdate.notes = notes?.trim() || null;
        if (serialOrImei !== undefined) termDataToUpdate.serialOrImei = serialOrImei?.trim() || null;
        if (recipientCpf !== undefined) termDataToUpdate.recipientCpf = String(recipientCpf).replace(/\D/g, '');
        if (recipientRole !== undefined) termDataToUpdate.recipientRole = recipientRole?.trim() || null;
        if (recipientSector !== undefined) termDataToUpdate.recipientSector = recipientSector?.trim() || null;
        if (recipientEmail !== undefined) termDataToUpdate.recipientEmail = recipientEmail?.trim() || null;
        if (recipientPhone !== undefined) termDataToUpdate.recipientPhone = recipientPhone?.trim() || null;
        if (deliveryCondition !== undefined) termDataToUpdate.deliveryCondition = deliveryCondition?.trim() || null;
        if (expectedReturnDate !== undefined) termDataToUpdate.expectedReturnDate = expectedReturnDate ? new Date(expectedReturnDate) : null;
        if (deviceValue !== undefined) termDataToUpdate.deviceValue = deviceValue ? Number(deviceValue) : null;

        if (allocationType !== undefined) {
          if (allocationType === 'CELULAR_TABLET') termDataToUpdate.category = 'CELULAR';
          else if (allocationType === 'NOTEBOOK_DESKTOP') termDataToUpdate.category = 'NOTEBOOK';
          else if (allocationType === 'COLETOR') termDataToUpdate.category = 'COLETOR';
          else termDataToUpdate.category = 'OUTRO';
        }

        if (Object.keys(termDataToUpdate).length > 0) {
          await tx.responsibilityTerm.update({
            where: { id: existing.term.id },
            data: termDataToUpdate
          });
        }
      }

      const updatedAllocation = await tx.inventoryAllocation.update({
        where: { id },
        data: dataToUpdate,
        include: {
          item: {
            select: {
              id: true,
              name: true,
              category: { select: { id: true, name: true } }
            }
          },
          branch: {
            select: { id: true, name: true }
          },
          term: {
            include: {
              branch: { select: { id: true, name: true } },
              technician: { select: { id: true, name: true, email: true, role: true } }
            }
          },
          user: {
            select: { id: true, name: true, avatar: true }
          },
          returnedByUser: {
            select: { id: true, name: true, avatar: true }
          }
        }
      });

      return {
        ...updatedAllocation,
        devicePassword: updatedAllocation.devicePassword ? decrypt(updatedAllocation.devicePassword) : null
      };
    });

    res.json(result);
  } catch (error) {
    console.error('Error updating inventory allocation:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const returnInventoryAllocation = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { quantity, condition = 'GOOD', notes } = req.body;
    const userId = (req as any).user.userId;

    const qtyToReturn = Number(quantity);
    if (isNaN(qtyToReturn) || qtyToReturn <= 0) {
      return res.status(400).json({ error: 'Quantidade inválida para devolução' });
    }

    const allocation = await prisma.inventoryAllocation.findUnique({
      where: { id },
      include: { item: true }
    });

    if (!allocation) {
      return res.status(404).json({ error: 'Alocação não encontrada' });
    }

    const pendingQty = allocation.quantity - allocation.returnedQuantity;
    if (qtyToReturn > pendingQty) {
      return res.status(400).json({ 
        error: `Quantidade maior do que a pendente. Saldo pendente: ${pendingQty}` 
      });
    }

    const isDefectiveReturn = condition === 'DEFECTIVE';

    const result = await prisma.$transaction(async (tx) => {
      const newReturnedQty = allocation.returnedQuantity + qtyToReturn;
      const isFullyReturned = newReturnedQty >= allocation.quantity;

      // 1. Atualiza o registro de alocação
      const updatedAllocation = await tx.inventoryAllocation.update({
        where: { id },
        data: {
          returnedQuantity: newReturnedQty,
          status: isFullyReturned ? 'RETURNED' : 'PARTIALLY_RETURNED',
          returnDate: isFullyReturned ? new Date() : null,
          returnedByUserId: userId,
          notes: notes ? (allocation.notes ? `${allocation.notes} | Devolução: ${notes}` : `Devolução: ${notes}`) : allocation.notes
        },
        include: {
          item: true,
          branch: true,
          user: { select: { id: true, name: true, avatar: true } },
          returnedByUser: { select: { id: true, name: true, avatar: true } }
        }
      });

      // 2. Atualiza os saldos do item de inventário
      await tx.inventoryItem.update({
        where: { id: allocation.itemId },
        data: {
          qtyInUse: { decrement: qtyToReturn },
          qtyAvailable: isDefectiveReturn ? undefined : { increment: qtyToReturn },
          qtyDefective: isDefectiveReturn ? { increment: qtyToReturn } : undefined
        }
      });

      // 3. Registra na trilha de auditoria contábil
      await tx.inventoryTransaction.create({
        data: {
          itemId: allocation.itemId,
          userId,
          type: 'IN',
          quantity: qtyToReturn,
          isDefective: isDefectiveReturn,
          isTransfer: true,
          reason: `Devolução (${allocation.recipient})${notes ? `: ${notes}` : ''}`
        }
      });

      // 4. Se tiver termo ativo vinculado e for devolução total, baixa o termo
      if (isFullyReturned) {
        await tx.responsibilityTerm.updateMany({
          where: { allocationId: allocation.id, status: 'ACTIVE' },
          data: {
            status: 'RETURNED',
            returnDate: new Date(),
            returnCondition: notes ? (isDefectiveReturn ? `Avaria: ${notes}` : notes) : (isDefectiveReturn ? 'Devolvido com avaria' : 'Devolvido em bom estado')
          }
        });
      }

      return updatedAllocation;
    });

    res.json(result);
  } catch (error) {
    console.error('Error returning inventory allocation:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

