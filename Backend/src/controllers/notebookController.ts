import { Request, Response } from 'express';
import { prisma } from '../server';
import { 
  handleDeviceInventoryOnCreate, 
  handleDeviceInventoryOnDelete, 
  handleDeviceInventoryOnUpdate,
  recalculateComputerInventory 
} from '../utils/inventoryHelper';
import { generateAuthCode } from './termController';
import { parseLocalDate } from '../utils/dateHelper';

export const getNotebooks = async (req: Request, res: Response) => {
  try {
    const notebooks = await prisma.notebook.findMany({
      include: {
        branch: true,
        terms: {
          orderBy: { createdAt: 'desc' },
          take: 1
        }
      },
      orderBy: { name: 'asc' }
    });

    const enrichedNotebooks = notebooks.map(n => ({
      ...n,
      activeTerm: n.terms?.[0] || null
    }));

    res.json(enrichedNotebooks);
  } catch (error) {
    console.error('Error fetching notebooks:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

import { isValidCpf, isValidEmail, isValidPhone } from '../utils/validators';

export const createNotebook = async (req: Request, res: Response) => {
  try {
    const { name, type, userName, branchId, isDefective, notes, termData } = req.body;
    const userId = (req as any).user?.userId;

    if (!name || !userName || !branchId) {
      return res.status(400).json({ error: 'Campos obrigatórios ausentes: Modelo, Usuário e Filial.' });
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
    await handleDeviceInventoryOnCreate(categoryKey, name, isDefective || false, {
      recipientName: userName,
      branchId,
      userId,
      deviceId: newNotebook.id,
      deviceType: newNotebook.type as any,
      termData
    });
    await recalculateComputerInventory(newNotebook.type as 'NOTEBOOK' | 'PC');

    const createdTerm = await prisma.responsibilityTerm.findFirst({
      where: { notebookId: newNotebook.id, status: 'ACTIVE' },
      include: { branch: true, technician: { select: { id: true, name: true, email: true, role: true } } }
    });

    res.status(201).json({ ...newNotebook, activeTerm: createdTerm });
  } catch (error) {
    console.error('Error creating notebook:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateNotebook = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { name, type, userName, branchId, isDefective, notes, termData } = req.body;
    const userId = (req as any).user?.userId;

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

    let activeTerm = await prisma.responsibilityTerm.findFirst({
      where: { notebookId: id, status: 'ACTIVE' },
      include: { branch: true, technician: { select: { id: true, name: true, email: true, role: true } } }
    });

    if (termData && termData.generateTerm && !activeTerm) {
      const authCode = generateAuthCode();
      const cleanCpf = String(termData.cpf || '').replace(/\D/g, '');
      activeTerm = await prisma.responsibilityTerm.create({
        data: {
          authCode,
          category: updated.type,
          recipientName: userName.trim(),
          recipientCpf: cleanCpf,
          recipientRole: termData.role?.trim() || null,
          recipientSector: termData.sector?.trim() || null,
          recipientEmail: termData.email?.trim() || null,
          recipientPhone: termData.phone?.trim() || null,
          deviceName: name.trim(),
          serialOrImei: termData.serialOrImei?.trim() || 'N/A',
          deviceValue: termData.deviceValue ? Number(termData.deviceValue) : null,
          accessories: Array.isArray(termData.accessories) ? termData.accessories : [],
          deliveryCondition: termData.deliveryCondition?.trim() || 'Bom estado',
          deliveryDate: termData.deliveryDate ? parseLocalDate(termData.deliveryDate) : new Date(),
          expectedReturnDate: termData.expectedReturnDate ? parseLocalDate(termData.expectedReturnDate) : null,
          notes: notes || termData.notes?.trim() || null,
          branchId: branchId || oldNotebook.branchId,
          technicianId: userId,
          notebookId: id,
          status: 'ACTIVE'
        },
        include: { branch: true, technician: { select: { id: true, name: true, email: true, role: true } } }
      });
    }

    res.json({ ...updated, activeTerm });
  } catch (error) {
    console.error('Error updating notebook:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const deleteNotebook = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const returnWithDefect = req.query.returnWithDefect !== undefined ? req.query.returnWithDefect === 'true' : undefined;
    const returnCondition = req.query.returnCondition ? String(req.query.returnCondition) : undefined;
    const userId = (req as any).user?.userId;

    const notebook = await prisma.notebook.findUnique({ where: { id } });
    if (!notebook) return res.status(404).json({ error: 'Not found' });

    const isDefectiveOnReturn = returnWithDefect !== undefined ? returnWithDefect : notebook.isDefective;
    const categoryKey = notebook.type === 'NOTEBOOK' ? 'INVENTORY_CATEGORY_NOTEBOOK' : 'INVENTORY_CATEGORY_PC';
    
    // Atualiza termo e inventário ANTES de deletar o dispositivo para preservar os vínculos
    await handleDeviceInventoryOnDelete(categoryKey, notebook.name, isDefectiveOnReturn, {
      deviceId: notebook.id,
      recipientName: notebook.userName,
      userId,
      returnCondition,
    });

    await prisma.notebook.delete({
      where: { id }
    });

    await recalculateComputerInventory(notebook.type as 'NOTEBOOK' | 'PC');

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting notebook:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
