import { Request, Response } from 'express';
import { prisma } from '../server';
import crypto from 'crypto';
import { parseLocalDate } from '../utils/dateHelper';
import path from 'path';
import fs from 'fs';
import { AuthRequest } from '../middlewares/authMiddleware';
import { hasUserPermission } from '../middlewares/rbacMiddleware';
import { sanitizeFilename } from '../middlewares/uploadMiddleware';

const termsUploadDir = path.resolve(__dirname, '../../uploads/terms');

const safeTermInclude = {
  branch: true,
  technician: {
    select: { id: true, name: true, email: true, role: true },
  },
  signedUploadedBy: {
    select: { id: true, name: true, email: true, avatar: true },
  },
  allocation: {
    select: {
      id: true,
      itemId: true,
      recipient: true,
      quantity: true,
      returnedQuantity: true,
      branchId: true,
      branch: { select: { id: true, name: true } },
      item: { select: { id: true, name: true } },
    },
  },
};

export const generateAuthCode = (prefix = 'SCTI-TR') => {
  const year = new Date().getFullYear();
  const randomHex = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `${prefix}-${year}-${randomHex.slice(0, 4)}-${randomHex.slice(4, 8)}`;
};

export const getTerms = async (req: Request, res: Response) => {
  try {
    const { status, branchId, category, search, signatureStatus } = req.query;

    const andConditions: any[] = [];

    if (status && typeof status === 'string' && status !== 'ALL') {
      andConditions.push({ status }); // 'ACTIVE' | 'RETURNED' | 'CANCELED'
    }

    if (signatureStatus && typeof signatureStatus === 'string' && signatureStatus !== 'ALL') {
      if (signatureStatus === 'SIGNED') {
        andConditions.push({ signedFileUrl: { not: null } });
      } else if (signatureStatus === 'PENDING') {
        andConditions.push({ signedFileUrl: null });
      }
    }

    if (branchId && typeof branchId === 'string' && branchId !== 'ALL') {
      andConditions.push({ branchId });
    }

    if (category && typeof category === 'string' && category !== 'ALL') {
      const catTrim = category.trim();
      const upper = catTrim.toUpperCase();
      const catOrConditions: any[] = [
        { category: { equals: catTrim, mode: 'insensitive' } },
        { category: { contains: catTrim, mode: 'insensitive' } }
      ];

      if (upper === 'COLETOR' || upper === 'COLLECTOR') {
        catOrConditions.push({ category: { equals: 'COLLECTOR', mode: 'insensitive' } });
        catOrConditions.push({ category: { equals: 'COLETOR', mode: 'insensitive' } });
      }
      if (upper.includes('PC') || upper.includes('COMPUTADOR')) {
        catOrConditions.push({ category: { equals: 'PC', mode: 'insensitive' } });
        catOrConditions.push({ category: { equals: 'COMPUTADOR', mode: 'insensitive' } });
      }

      andConditions.push({ OR: catOrConditions });
    }

    if (search && typeof search === 'string' && search.trim()) {
      const term = search.trim();
      const cleanDigits = term.replace(/\D/g, '');
      andConditions.push({
        OR: [
          { recipientName: { contains: term, mode: 'insensitive' } },
          { recipientCpf: { contains: cleanDigits || term, mode: 'insensitive' } },
          { serialOrImei: { contains: term, mode: 'insensitive' } },
          { authCode: { contains: term, mode: 'insensitive' } },
          { deviceName: { contains: term, mode: 'insensitive' } },
          { chipNumber: { contains: term, mode: 'insensitive' } },
        ]
      });
    }

    const where: any = andConditions.length > 0 ? { AND: andConditions } : {};

    const terms = await prisma.responsibilityTerm.findMany({
      where,
      include: safeTermInclude,
      orderBy: { createdAt: 'desc' },
    });

    res.json(terms);
  } catch (error) {
    console.error('Error fetching responsibility terms:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getTermById = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);

    const term = await prisma.responsibilityTerm.findFirst({
      where: {
        OR: [
          { id },
          { authCode: id }
        ]
      },
      include: safeTermInclude,
    });

    if (!term) {
      return res.status(404).json({ error: 'Termo não encontrado' });
    }

    res.json(term);
  } catch (error) {
    console.error('Error fetching term by id:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getTermDevices = async (_req: Request, res: Response) => {
  try {
    const items = await prisma.inventoryItem.findMany({
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
    return res.json(items);
  } catch (error) {
    console.error('Error fetching term devices:', error);
    return res.status(500).json({ error: 'Erro ao listar dispositivos para filtro.' });
  }
};

import { isValidCpf, isValidEmail, isValidPhone } from '../utils/validators';

export const createTerm = async (req: Request, res: Response) => {
  try {
    const technicianId = (req as any).user?.userId;
    if (!technicianId) {
      return res.status(401).json({ error: 'Não autorizado' });
    }

    const {
      category,
      recipientName,
      recipientCpf,
      recipientRole,
      recipientSector,
      recipientEmail,
      recipientPhone,
      deviceName,
      serialOrImei,
      deviceValue,
      chipNumber,
      deviceEmail,
      accessories,
      deliveryCondition,
      deliveryDate,
      expectedReturnDate,
      notes,
      branchId,
      allocationId,
      quantity,
    } = req.body;

    if (!recipientName || !recipientCpf || !recipientEmail || !recipientPhone || !deviceName || !serialOrImei || !branchId) {
      return res.status(400).json({
        error: 'Campos obrigatórios: Nome, CPF, E-mail, Telefone/Contato do Colaborador, Dispositivo, Serial/IMEI e Filial'
      });
    }

    if (!isValidCpf(recipientCpf)) {
      return res.status(400).json({ error: 'O CPF do colaborador informado é inválido.' });
    }

    if (!isValidEmail(recipientEmail)) {
      return res.status(400).json({ error: 'O e-mail do colaborador informado é inválido.' });
    }

    if (!isValidPhone(recipientPhone)) {
      return res.status(400).json({ error: 'O telefone do colaborador informado é inválido.' });
    }

    if (deviceEmail && !isValidEmail(deviceEmail)) {
      return res.status(400).json({ error: 'O e-mail do aparelho informado é inválido.' });
    }

    if (chipNumber && !isValidPhone(chipNumber)) {
      return res.status(400).json({ error: 'O número de linha/chip informado é inválido.' });
    }

    const cleanCpf = String(recipientCpf).replace(/\D/g, '');
    const authCode = generateAuthCode();

    const newTerm = await prisma.responsibilityTerm.create({
      data: {
        authCode,
        category: category || 'OUTRO',
        recipientName: recipientName.trim(),
        recipientCpf: cleanCpf,
        recipientRole: recipientRole?.trim() || null,
        recipientSector: recipientSector?.trim() || null,
        recipientEmail: recipientEmail?.trim() || null,
        recipientPhone: recipientPhone?.trim() || null,
        deviceName: deviceName.trim(),
        serialOrImei: serialOrImei.trim(),
        deviceValue: deviceValue ? Number(deviceValue) : null,
        chipNumber: chipNumber?.trim() || null,
        deviceEmail: deviceEmail?.trim() || null,
        accessories: Array.isArray(accessories) ? accessories : [],
        deliveryCondition: deliveryCondition?.trim() || 'Bom estado',
        deliveryDate: parseLocalDate(deliveryDate),
        expectedReturnDate: expectedReturnDate ? parseLocalDate(expectedReturnDate) : null,
        notes: notes?.trim() || null,
        quantity: quantity ? Number(quantity) : 1,
        branchId,
        technicianId,
        allocationId: allocationId || null,
        status: 'ACTIVE',
      },
      include: {
        branch: true,
        technician: {
          select: { id: true, name: true, email: true, role: true }
        }
      }
    });

    res.status(201).json(newTerm);
  } catch (error) {
    console.error('Error creating responsibility term:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateTerm = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const {
      recipientName,
      recipientCpf,
      recipientRole,
      recipientSector,
      recipientEmail,
      recipientPhone,
      deviceName,
      serialOrImei,
      deviceValue,
      chipNumber,
      deviceEmail,
      accessories,
      deliveryCondition,
      deliveryDate,
      expectedReturnDate,
      notes,
      branchId,
    } = req.body;

    const existing = await prisma.responsibilityTerm.findUnique({
      where: { id },
      include: { allocation: true }
    });
    if (!existing) {
      return res.status(404).json({ error: 'Termo não encontrado' });
    }

    if (recipientCpf && !isValidCpf(recipientCpf)) {
      return res.status(400).json({ error: 'O CPF do colaborador informado é inválido.' });
    }
    if (recipientEmail && !isValidEmail(recipientEmail)) {
      return res.status(400).json({ error: 'O e-mail do colaborador informado é inválido.' });
    }
    if (recipientPhone && !isValidPhone(recipientPhone)) {
      return res.status(400).json({ error: 'O telefone do colaborador informado é inválido.' });
    }
    if (deviceEmail && !isValidEmail(deviceEmail)) {
      return res.status(400).json({ error: 'O e-mail do aparelho informado é inválido.' });
    }
    if (chipNumber && !isValidPhone(chipNumber)) {
      return res.status(400).json({ error: 'O número de linha/chip informado é inválido.' });
    }

    const dataToUpdate: any = {};
    if (recipientName !== undefined) dataToUpdate.recipientName = recipientName.trim();
    if (recipientCpf !== undefined) dataToUpdate.recipientCpf = String(recipientCpf).replace(/\D/g, '');
    if (recipientRole !== undefined) dataToUpdate.recipientRole = recipientRole?.trim() || null;
    if (recipientSector !== undefined) dataToUpdate.recipientSector = recipientSector?.trim() || null;
    if (recipientEmail !== undefined) dataToUpdate.recipientEmail = recipientEmail?.trim() || null;
    if (recipientPhone !== undefined) dataToUpdate.recipientPhone = recipientPhone?.trim() || null;
    if (deviceName !== undefined) dataToUpdate.deviceName = deviceName.trim();
    if (serialOrImei !== undefined) dataToUpdate.serialOrImei = serialOrImei.trim();
    if (deviceValue !== undefined) dataToUpdate.deviceValue = deviceValue ? Number(deviceValue) : null;
    if (chipNumber !== undefined) dataToUpdate.chipNumber = chipNumber?.trim() || null;
    if (deviceEmail !== undefined) dataToUpdate.deviceEmail = deviceEmail?.trim() || null;
    if (accessories !== undefined) dataToUpdate.accessories = Array.isArray(accessories) ? accessories : [];
    if (deliveryCondition !== undefined) dataToUpdate.deliveryCondition = deliveryCondition?.trim() || null;
    if (deliveryDate !== undefined) dataToUpdate.deliveryDate = parseLocalDate(deliveryDate);
    if (expectedReturnDate !== undefined) dataToUpdate.expectedReturnDate = expectedReturnDate ? parseLocalDate(expectedReturnDate) : null;
    if (notes !== undefined) dataToUpdate.notes = notes?.trim() || null;
    if (branchId !== undefined) dataToUpdate.branchId = branchId;

    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.responsibilityTerm.update({
        where: { id },
        data: dataToUpdate,
        include: safeTermInclude,
      });

      // Se tiver alocação vinculada, sincroniza com os dados correspondentes
      if (existing.allocationId) {
        const allocDataToUpdate: any = {};
        if (recipientName !== undefined) allocDataToUpdate.recipient = recipientName.trim();
        if (branchId !== undefined) allocDataToUpdate.branchId = branchId;
        if (chipNumber !== undefined) allocDataToUpdate.phoneNumber = chipNumber?.trim() || null;
        if (deviceEmail !== undefined) allocDataToUpdate.deviceEmail = deviceEmail?.trim() || null;
        if (notes !== undefined) allocDataToUpdate.notes = notes?.trim() || null;

        if (Object.keys(allocDataToUpdate).length > 0) {
          await tx.inventoryAllocation.update({
            where: { id: existing.allocationId },
            data: allocDataToUpdate
          });
        }
      }

      return updated;
    });

    res.json(result);
  } catch (error) {
    console.error('Error updating responsibility term:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const returnTerm = async (req: AuthRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    const { returnCondition, returnDate, quantity, notes } = req.body;
    const userId = req.user?.userId;

    const term = await prisma.responsibilityTerm.findUnique({
      where: { id },
      include: { allocation: true }
    });

    if (!term) {
      return res.status(404).json({ error: 'Termo não encontrado' });
    }

    if (term.allocation && (!req.user || !hasUserPermission(req.user, 'inventory', 'edit'))) {
      return res.status(403).json({
        error: 'Acesso negado. Devolução de termo vinculado ao inventário requer permissão de edição no Inventário.',
      });
    }

    const resolvedReturnDate = returnDate ? parseLocalDate(returnDate) : new Date();
    const isDefectiveReturn = returnCondition && returnCondition.toLowerCase().includes('avaria');

    const result = await prisma.$transaction(async (tx) => {
      // 1. Se houver alocação vinculada no inventário
      if (term.allocation) {
        const pendingQty = term.allocation.quantity - term.allocation.returnedQuantity;
        const qtyToReturn = quantity !== undefined ? Number(quantity) : pendingQty;

        if (isNaN(qtyToReturn) || qtyToReturn <= 0) {
          throw new Error('Quantidade inválida para devolução');
        }
        if (qtyToReturn > pendingQty) {
          throw new Error(`Quantidade maior do que a pendente. Saldo pendente: ${pendingQty}`);
        }

        const newReturnedQty = term.allocation.returnedQuantity + qtyToReturn;
        const isFullyReturned = newReturnedQty >= term.allocation.quantity;

        // Atualiza alocação
        await tx.inventoryAllocation.update({
          where: { id: term.allocation.id },
          data: {
            returnedQuantity: newReturnedQty,
            status: isFullyReturned ? 'RETURNED' : 'PARTIALLY_RETURNED',
            returnDate: isFullyReturned ? resolvedReturnDate : null,
            returnedByUserId: userId || null,
            notes: notes ? (term.allocation.notes ? `${term.allocation.notes} | Devolução: ${notes}` : `Devolução: ${notes}`) : term.allocation.notes
          }
        });

        // Atualiza estoque do item de inventário
        await tx.inventoryItem.update({
          where: { id: term.allocation.itemId },
          data: {
            qtyInUse: { decrement: qtyToReturn },
            ...(isDefectiveReturn
              ? { qtyDefective: { increment: qtyToReturn } }
              : { qtyAvailable: { increment: qtyToReturn } }),
          }
        });

        // Registra transação contábil
        await tx.inventoryTransaction.create({
          data: {
            itemId: term.allocation.itemId,
            userId: userId || term.technicianId,
            type: 'IN',
            quantity: qtyToReturn,
            isDefective: Boolean(isDefectiveReturn),
            isTransfer: true,
            reason: `Devolução Termo TR-${term.termNumber} (${term.recipientName})${notes ? `: ${notes}` : ''}`
          }
        });

        // Atualiza o Termo: status só vira RETURNED se devolução total
        const updatedTerm = await tx.responsibilityTerm.update({
          where: { id },
          data: {
            status: isFullyReturned ? 'RETURNED' : term.status,
            returnDate: isFullyReturned ? resolvedReturnDate : term.returnDate,
            returnCondition: returnCondition?.trim() || (isDefectiveReturn ? 'Devolvido com avaria' : 'Devolvido em bom estado'),
            notes: notes ? (term.notes ? `${term.notes} | Devolução: ${notes}` : `Devolução: ${notes}`) : term.notes
          },
          include: safeTermInclude,
        });

        return updatedTerm;
      } else {
        // Sem alocação vinculada
        const updatedTerm = await tx.responsibilityTerm.update({
          where: { id },
          data: {
            status: 'RETURNED',
            returnDate: resolvedReturnDate,
            returnCondition: returnCondition?.trim() || 'Devolvido',
          },
          include: safeTermInclude,
        });

        return updatedTerm;
      }
    });

    res.json(result);
  } catch (error: any) {
    console.error('Error returning responsibility term:', error);
    res.status(400).json({ error: error.message || 'Internal server error' });
  }
};

export const uploadSignedTerm = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const userId = (req as any).user?.userId;
    const file = req.file;

    if (!file) {
      return res.status(400).json({ error: 'Nenhum arquivo enviado' });
    }

    const term = await prisma.responsibilityTerm.findUnique({ where: { id } });
    if (!term) {
      if (file.path && fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
      return res.status(404).json({ error: 'Termo de responsabilidade não encontrado' });
    }

    // Se já havia um arquivo anexado anteriormente, remove o antigo do disco com segurança
    if (term.signedFileUrl) {
      try {
        const oldFilePath = path.join(termsUploadDir, path.basename(term.signedFileUrl));
        if (fs.existsSync(oldFilePath)) {
          fs.unlinkSync(oldFilePath);
        }
      } catch (err) {
        console.warn('Erro ao remover arquivo assinado antigo:', err);
      }
    }

    const { notes } = req.body;
    const relativeUrl = `/uploads/terms/${file.filename}`;

    const updated = await prisma.responsibilityTerm.update({
      where: { id },
      data: {
        signedFileUrl: relativeUrl,
        signedFileName: sanitizeFilename(file.originalname),
        signedFileSize: file.size,
        signedMimeType: file.mimetype,
        signedUploadedAt: new Date(),
        signedUploadedById: userId || null,
        signedNotes: notes?.trim() || null,
      },
      include: safeTermInclude,
    });

    res.json(updated);
  } catch (error) {
    console.error('Error uploading signed term:', error);
    res.status(500).json({ error: 'Erro ao anexar termo assinado' });
  }
};

export const removeSignedTerm = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);

    const term = await prisma.responsibilityTerm.findUnique({ where: { id } });
    if (!term) {
      return res.status(404).json({ error: 'Termo de responsabilidade não encontrado' });
    }

    if (term.signedFileUrl) {
      try {
        const filePath = path.join(termsUploadDir, path.basename(term.signedFileUrl));
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      } catch (err) {
        console.warn('Erro ao remover arquivo assinado do disco:', err);
      }
    }

    const updated = await prisma.responsibilityTerm.update({
      where: { id },
      data: {
        signedFileUrl: null,
        signedFileName: null,
        signedFileSize: null,
        signedMimeType: null,
        signedUploadedAt: null,
        signedUploadedById: null,
        signedNotes: null,
      },
      include: safeTermInclude,
    });

    res.json(updated);
  } catch (error) {
    console.error('Error removing signed term:', error);
    res.status(500).json({ error: 'Erro ao remover anexo do termo assinado' });
  }
};

export const deleteTerm = async (req: AuthRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    const userId = req.user?.userId;

    const term = await prisma.responsibilityTerm.findUnique({
      where: { id },
      include: { allocation: true }
    });
    if (!term) {
      return res.status(404).json({ error: 'Termo não encontrado' });
    }

    if (
      term.allocation &&
      (!req.user ||
        (!hasUserPermission(req.user, 'inventory', 'edit') &&
          !hasUserPermission(req.user, 'inventory', 'delete')))
    ) {
      return res.status(403).json({
        error: 'Acesso negado. Exclusão de termo vinculado ao inventário requer permissão de edição ou exclusão no Inventário.',
      });
    }

    // Limpa anexo do termo assinado se existir
    if (term.signedFileUrl) {
      try {
        const filePath = path.join(termsUploadDir, path.basename(term.signedFileUrl));
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      } catch (err) {
        console.warn('Erro ao remover arquivo assinado físico do termo excluído:', err);
      }
    }

    await prisma.$transaction(async (tx) => {
      // Se o termo tiver allocationId: localize a alocação, calcule a quantidade restante pendente,
      // retorne esse saldo ao estoque do InventoryItem, crie a transação de auditoria e delete a alocação.
      if (term.allocation) {
        const pendingQty = term.allocation.quantity - term.allocation.returnedQuantity;
        if (pendingQty > 0) {
          await tx.inventoryItem.update({
            where: { id: term.allocation.itemId },
            data: {
              qtyInUse: { decrement: pendingQty },
              ...(term.allocation.isDefective
                ? { qtyDefective: { increment: pendingQty } }
                : { qtyAvailable: { increment: pendingQty } })
            }
          });

          await tx.inventoryTransaction.create({
            data: {
              itemId: term.allocation.itemId,
              userId: userId || term.technicianId,
              type: 'IN',
              quantity: pendingQty,
              isDefective: term.allocation.isDefective,
              isTransfer: true,
              reason: `Cancelamento/Exclusão do Termo TR-${term.termNumber} (${term.recipientName})`
            }
          });
        }

        await tx.inventoryAllocation.delete({ where: { id: term.allocation.id } });
      }

      await tx.responsibilityTerm.delete({ where: { id } });
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting responsibility term:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
