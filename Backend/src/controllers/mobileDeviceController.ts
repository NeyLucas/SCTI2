import { Request, Response } from 'express';
import { MobileType } from '@prisma/client';
import { prisma } from '../server';
import { encrypt, decrypt } from '../utils/cryptoUtils';
import { 
  handleDeviceInventoryOnCreate, 
  handleDeviceInventoryOnDelete, 
  handleDeviceInventoryOnUpdate,
  recalculateMobileInventory 
} from '../utils/inventoryHelper';
import { generateAuthCode } from './termController';
import { parseLocalDate } from '../utils/dateHelper';
import { isValidCpf, isValidEmail, isValidPhone, cleanDigits } from '../utils/validators';

export const getMobiles = async (req: Request, res: Response) => {
  try {
    const mobiles = await prisma.mobileDevice.findMany({
      include: {
        branch: true,
        terms: {
          orderBy: { createdAt: 'desc' },
          take: 1
        }
      },
      orderBy: { name: 'asc' }
    });

    const decryptedMobiles = mobiles.map(m => ({
      ...m,
      emailPassword: m.emailPassword ? decrypt(m.emailPassword) : null,
      activeTerm: m.terms?.[0] || null
    }));

    res.json(decryptedMobiles);
  } catch (error) {
    console.error('Error fetching mobiles:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createMobile = async (req: Request, res: Response) => {
  try {
    const { name, type, userName, rca, email, emailPassword, number, isDefective, branchId, termData } = req.body;
    const userId = (req as any).user?.userId;
    
    if (!name || !type || !branchId || !userName || !email || !emailPassword) {
      return res.status(400).json({ error: 'Campos obrigatórios ausentes.' });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'O e-mail do aparelho informado é inválido.' });
    }

    if (number && !isValidPhone(number)) {
      return res.status(400).json({ error: 'O número de linha/chip informado é inválido.' });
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

    const newMobile = await prisma.mobileDevice.create({
      data: {
        name: name.trim(),
        type: type as MobileType,
        userName: userName.trim(),
        rca: rca ? cleanDigits(rca) : null,
        email: email.trim(),
        emailPassword: encryptedPassword as string,
        number: number ? number.trim() : null,
        isDefective: isDefective || false,
        branchId
      },
      include: { branch: true }
    });

    // Atualiza estoque no inventário e opcionalmente gera alocação e termo
    const categoryKey = type === 'CELULAR' ? 'INVENTORY_CATEGORY_MOBILE' : 'INVENTORY_CATEGORY_TABLET';
    await handleDeviceInventoryOnCreate(categoryKey, name, isDefective || false, {
      recipientName: userName,
      branchId,
      userId,
      deviceId: newMobile.id,
      deviceType: type as any,
      termData: termData ? {
        ...termData,
        chipNumber: termData.chipNumber || number,
        deviceEmail: email,
      } : undefined
    });
    await recalculateMobileInventory(type as MobileType);

    // Retorna o novo mobile com termo se tiver sido criado
    const createdTerm = await prisma.responsibilityTerm.findFirst({
      where: { mobileDeviceId: newMobile.id, status: 'ACTIVE' },
      include: { branch: true, technician: { select: { id: true, name: true, email: true, role: true } } }
    });

    res.status(201).json({ ...newMobile, activeTerm: createdTerm });
  } catch (error) {
    console.error('Error creating mobile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateMobile = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { name, type, userName, rca, email, emailPassword, number, isDefective, branchId, termData } = req.body;
    const userId = (req as any).user?.userId;

    const oldMobile = await prisma.mobileDevice.findUnique({ where: { id } });
    if (!oldMobile) return res.status(404).json({ error: 'Not found' });

    const dataToUpdate: any = { name, type, userName, rca, email, number, isDefective, branchId };

    if (emailPassword && emailPassword.trim() !== '') {
      dataToUpdate.emailPassword = encrypt(emailPassword);
    }

    const updated = await prisma.mobileDevice.update({
      where: { id },
      data: dataToUpdate,
      include: { branch: true }
    });

    const catKey = type === 'CELULAR' ? 'INVENTORY_CATEGORY_MOBILE' : 'INVENTORY_CATEGORY_TABLET';
    await handleDeviceInventoryOnUpdate(catKey, oldMobile.name, name, oldMobile.isDefective, isDefective || false);
    await recalculateMobileInventory(type as MobileType);

    // Se o usuário optou por gerar termo durante a edição e não há termo ativo
    let activeTerm = await prisma.responsibilityTerm.findFirst({
      where: { mobileDeviceId: id, status: 'ACTIVE' },
      include: { branch: true, technician: { select: { id: true, name: true, email: true, role: true } } }
    });

    if (termData && termData.generateTerm && !activeTerm) {
      const authCode = generateAuthCode();
      const cleanCpf = String(termData.cpf || '').replace(/\D/g, '');
      activeTerm = await prisma.responsibilityTerm.create({
        data: {
          authCode,
          category: type,
          recipientName: userName.trim(),
          recipientCpf: cleanCpf,
          recipientRole: termData.role?.trim() || null,
          recipientSector: termData.sector?.trim() || null,
          recipientEmail: termData.email?.trim() || null,
          recipientPhone: termData.phone?.trim() || null,
          deviceName: name.trim(),
          serialOrImei: termData.serialOrImei?.trim() || 'N/A',
          deviceValue: termData.deviceValue ? Number(termData.deviceValue) : null,
          chipNumber: termData.chipNumber?.trim() || number?.trim() || null,
          deviceEmail: email?.trim() || null,
          accessories: Array.isArray(termData.accessories) ? termData.accessories : [],
          deliveryCondition: termData.deliveryCondition?.trim() || 'Bom estado',
          deliveryDate: termData.deliveryDate ? parseLocalDate(termData.deliveryDate) : new Date(),
          expectedReturnDate: termData.expectedReturnDate ? parseLocalDate(termData.expectedReturnDate) : null,
          notes: termData.notes?.trim() || null,
          branchId: branchId || oldMobile.branchId,
          technicianId: userId,
          mobileDeviceId: id,
          status: 'ACTIVE'
        },
        include: { branch: true, technician: { select: { id: true, name: true, email: true, role: true } } }
      });
    }

    res.json({ ...updated, activeTerm });
  } catch (error) {
    console.error('Error updating mobile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const deleteMobile = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const returnWithDefect = req.query.returnWithDefect !== undefined ? req.query.returnWithDefect === 'true' : undefined;
    const returnCondition = req.query.returnCondition ? String(req.query.returnCondition) : undefined;
    const userId = (req as any).user?.userId;
    
    const mobile = await prisma.mobileDevice.findUnique({ where: { id } });
    if (!mobile) return res.status(404).json({ error: 'Not found' });

    const isDefectiveOnReturn = returnWithDefect !== undefined ? returnWithDefect : mobile.isDefective;
    const catKey = mobile.type === 'CELULAR' ? 'INVENTORY_CATEGORY_MOBILE' : 'INVENTORY_CATEGORY_TABLET';
    
    // Atualiza termo e inventário ANTES de deletar o dispositivo para preservar os vínculos
    await handleDeviceInventoryOnDelete(catKey, mobile.name, isDefectiveOnReturn, {
      deviceId: mobile.id,
      recipientName: mobile.userName,
      userId,
      returnCondition,
    });

    await prisma.mobileDevice.delete({
      where: { id }
    });

    await recalculateMobileInventory(mobile.type);

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting mobile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
