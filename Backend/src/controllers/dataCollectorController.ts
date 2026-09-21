import { Request, Response } from 'express';
import { prisma } from '../server';
import { encrypt, decrypt } from '../utils/cryptoUtils';
import { 
  handleDeviceInventoryOnCreate, 
  handleDeviceInventoryOnDelete, 
  handleDeviceInventoryOnUpdate,
  recalculateCollectorInventory 
} from '../utils/inventoryHelper';
import { generateAuthCode } from './termController';
import { parseLocalDate } from '../utils/dateHelper';

export const getCollectors = async (req: Request, res: Response) => {
  try {
    const collectors = await prisma.dataCollector.findMany({
      include: {
        branch: true,
        terms: {
          orderBy: { createdAt: 'desc' },
          take: 1
        }
      },
      orderBy: { name: 'asc' }
    });

    const decryptedCollectors = collectors.map(c => ({
      ...c,
      emailPassword: c.emailPassword ? decrypt(c.emailPassword) : null,
      activeTerm: c.terms?.[0] || null
    }));

    res.json(decryptedCollectors);
  } catch (error) {
    console.error('Error fetching collectors:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

import { isValidCpf, isValidEmail, isValidPhone } from '../utils/validators';

export const createCollector = async (req: Request, res: Response) => {
  try {
    const { name, remoteUser, email, emailPassword, isDefective, branchId, termData } = req.body;
    const userId = (req as any).user?.userId;
    
    if (!name || !branchId || !remoteUser || !email || !emailPassword) {
      return res.status(400).json({ error: 'Campos obrigatórios ausentes.' });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'O e-mail da conta do coletor informado é inválido.' });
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

    let encryptedPassword = null;
    if (emailPassword && emailPassword.trim() !== '') {
      encryptedPassword = encrypt(emailPassword);
    }

    const newCollector = await prisma.dataCollector.create({
      data: {
        name,
        remoteUser,
        email,
        emailPassword: encryptedPassword as string,
        isDefective: isDefective || false,
        branchId
      },
      include: { branch: true }
    });

    await handleDeviceInventoryOnCreate('INVENTORY_CATEGORY_COLLECTOR', name, isDefective || false, {
      recipientName: remoteUser,
      branchId,
      userId,
      deviceId: newCollector.id,
      deviceType: 'COLLECTOR',
      termData: termData ? {
        ...termData,
        deviceEmail: email,
      } : undefined
    });
    await recalculateCollectorInventory();

    const createdTerm = await prisma.responsibilityTerm.findFirst({
      where: { dataCollectorId: newCollector.id, status: 'ACTIVE' },
      include: { branch: true, technician: { select: { id: true, name: true, email: true, role: true } } }
    });

    res.status(201).json({ ...newCollector, activeTerm: createdTerm });
  } catch (error) {
    console.error('Error creating collector:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateCollector = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { name, remoteUser, email, emailPassword, isDefective, branchId, termData } = req.body;
    const userId = (req as any).user?.userId;

    const oldCollector = await prisma.dataCollector.findUnique({ where: { id } });
    if (!oldCollector) return res.status(404).json({ error: 'Not found' });

    const dataToUpdate: any = { name, remoteUser, email, isDefective, branchId };

    if (emailPassword && emailPassword.trim() !== '') {
      dataToUpdate.emailPassword = encrypt(emailPassword);
    }

    const updated = await prisma.dataCollector.update({
      where: { id },
      data: dataToUpdate,
      include: { branch: true }
    });

    await handleDeviceInventoryOnUpdate('INVENTORY_CATEGORY_COLLECTOR', oldCollector.name, name, oldCollector.isDefective, isDefective || false);
    await recalculateCollectorInventory();

    let activeTerm = await prisma.responsibilityTerm.findFirst({
      where: { dataCollectorId: id, status: 'ACTIVE' },
      include: { branch: true, technician: { select: { id: true, name: true, email: true, role: true } } }
    });

    if (termData && termData.generateTerm && !activeTerm) {
      const authCode = generateAuthCode();
      const cleanCpf = String(termData.cpf || '').replace(/\D/g, '');
      activeTerm = await prisma.responsibilityTerm.create({
        data: {
          authCode,
          category: 'COLLECTOR',
          recipientName: remoteUser.trim(),
          recipientCpf: cleanCpf,
          recipientRole: termData.role?.trim() || null,
          recipientSector: termData.sector?.trim() || null,
          recipientEmail: termData.email?.trim() || null,
          recipientPhone: termData.phone?.trim() || null,
          deviceName: name.trim(),
          serialOrImei: termData.serialOrImei?.trim() || 'N/A',
          deviceValue: termData.deviceValue ? Number(termData.deviceValue) : null,
          deviceEmail: email?.trim() || null,
          accessories: Array.isArray(termData.accessories) ? termData.accessories : [],
          deliveryCondition: termData.deliveryCondition?.trim() || 'Bom estado',
          deliveryDate: termData.deliveryDate ? parseLocalDate(termData.deliveryDate) : new Date(),
          expectedReturnDate: termData.expectedReturnDate ? parseLocalDate(termData.expectedReturnDate) : null,
          notes: termData.notes?.trim() || null,
          branchId: branchId || oldCollector.branchId,
          technicianId: userId,
          dataCollectorId: id,
          status: 'ACTIVE'
        },
        include: { branch: true, technician: { select: { id: true, name: true, email: true, role: true } } }
      });
    }

    res.json({ ...updated, activeTerm });
  } catch (error) {
    console.error('Error updating collector:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const deleteCollector = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const returnWithDefect = req.query.returnWithDefect !== undefined ? req.query.returnWithDefect === 'true' : undefined;
    const returnCondition = req.query.returnCondition ? String(req.query.returnCondition) : undefined;
    const userId = (req as any).user?.userId;
    
    const collector = await prisma.dataCollector.findUnique({ where: { id } });
    if (!collector) return res.status(404).json({ error: 'Not found' });

    const isDefectiveOnReturn = returnWithDefect !== undefined ? returnWithDefect : collector.isDefective;
    
    // Atualiza termo e inventário ANTES de deletar o dispositivo para preservar os vínculos
    await handleDeviceInventoryOnDelete('INVENTORY_CATEGORY_COLLECTOR', collector.name, isDefectiveOnReturn, {
      deviceId: collector.id,
      recipientName: collector.remoteUser,
      userId,
      returnCondition,
    });

    await prisma.dataCollector.delete({
      where: { id }
    });

    await recalculateCollectorInventory();

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting collector:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
