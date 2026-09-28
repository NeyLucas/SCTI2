import { Request, Response } from 'express';
import { prisma } from '../server';
import crypto from 'crypto';
import { parseLocalDate } from '../utils/dateHelper';
import path from 'path';
import fs from 'fs';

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
      include: {
        branch: true,
        technician: {
          select: { id: true, name: true, email: true, role: true }
        },
        signedUploadedBy: {
          select: { id: true, name: true, email: true, avatar: true }
        },
        allocation: {
          include: { item: true }
        },
        mobileDevice: true,
        notebook: true,
        dataCollector: true,
      },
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
      include: {
        branch: true,
        technician: {
          select: { id: true, name: true, email: true, role: true }
        },
        signedUploadedBy: {
          select: { id: true, name: true, email: true, avatar: true }
        },
        allocation: {
          include: { item: true }
        },
        mobileDevice: true,
        notebook: true,
        dataCollector: true,
      }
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
      mobileDeviceId,
      notebookId,
      dataCollectorId,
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
        branchId,
        technicianId,
        allocationId: allocationId || null,
        mobileDeviceId: mobileDeviceId || null,
        notebookId: notebookId || null,
        dataCollectorId: dataCollectorId || null,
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

    const existing = await prisma.responsibilityTerm.findUnique({ where: { id } });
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

    const updated = await prisma.responsibilityTerm.update({
      where: { id },
      data: dataToUpdate,
      include: {
        branch: true,
        technician: {
          select: { id: true, name: true, email: true, role: true }
        }
      }
    });

    res.json(updated);
  } catch (error) {
    console.error('Error updating responsibility term:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const returnTerm = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { returnCondition, returnDate } = req.body;
    const userId = (req as any).user?.userId;

    const term = await prisma.responsibilityTerm.findUnique({
      where: { id },
      include: { allocation: true }
    });

    if (!term) {
      return res.status(404).json({ error: 'Termo não encontrado' });
    }

    const resolvedReturnDate = returnDate ? parseLocalDate(returnDate) : new Date();

    const result = await prisma.$transaction(async (tx) => {
      // 1. Atualiza o Termo
      const updatedTerm = await tx.responsibilityTerm.update({
        where: { id },
        data: {
          status: 'RETURNED',
          returnDate: resolvedReturnDate,
          returnCondition: returnCondition?.trim() || 'Devolvido',
        },
        include: {
          branch: true,
          technician: {
            select: { id: true, name: true, email: true, role: true }
          }
        }
      });

      // 2. Se houver alocação vinculada no inventário que ainda está ativa, fecha-a
      if (term.allocation && term.allocation.status === 'IN_USE') {
        await tx.inventoryAllocation.update({
          where: { id: term.allocation.id },
          data: {
            status: 'RETURNED',
            returnDate: resolvedReturnDate,
            returnedQuantity: term.allocation.quantity,
            returnedByUserId: userId || null,
          }
        });

        // Retorna estoque no item
        const isDefectiveReturn = returnCondition && returnCondition.toLowerCase().includes('avaria');
        await tx.inventoryItem.update({
          where: { id: term.allocation.itemId },
          data: {
            qtyInUse: { decrement: term.allocation.quantity },
            ...(isDefectiveReturn
              ? { qtyDefective: { increment: term.allocation.quantity } }
              : { qtyAvailable: { increment: term.allocation.quantity } }),
          }
        });
      }

      return updatedTerm;
    });

    res.json(result);
  } catch (error) {
    console.error('Error returning responsibility term:', error);
    res.status(500).json({ error: 'Internal server error' });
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
        const oldFilePath = path.join(process.cwd(), 'uploads', 'terms', path.basename(term.signedFileUrl));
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
        signedFileName: file.originalname,
        signedFileSize: file.size,
        signedMimeType: file.mimetype,
        signedUploadedAt: new Date(),
        signedUploadedById: userId || null,
        signedNotes: notes?.trim() || null,
      },
      include: {
        branch: true,
        technician: {
          select: { id: true, name: true, email: true, role: true }
        },
        signedUploadedBy: {
          select: { id: true, name: true, email: true, avatar: true }
        },
        allocation: {
          include: { item: true }
        },
        mobileDevice: true,
        notebook: true,
        dataCollector: true,
      }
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
        const filePath = path.join(process.cwd(), 'uploads', 'terms', path.basename(term.signedFileUrl));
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
      include: {
        branch: true,
        technician: {
          select: { id: true, name: true, email: true, role: true }
        },
        signedUploadedBy: {
          select: { id: true, name: true, email: true, avatar: true }
        },
        allocation: {
          include: { item: true }
        },
        mobileDevice: true,
        notebook: true,
        dataCollector: true,
      }
    });

    res.json(updated);
  } catch (error) {
    console.error('Error removing signed term:', error);
    res.status(500).json({ error: 'Erro ao remover anexo do termo assinado' });
  }
};

export const deleteTerm = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);

    const term = await prisma.responsibilityTerm.findUnique({ where: { id } });
    if (!term) {
      return res.status(404).json({ error: 'Termo não encontrado' });
    }

    // Limpa anexo do termo assinado se existir
    if (term.signedFileUrl) {
      try {
        const filePath = path.join(process.cwd(), 'uploads', 'terms', path.basename(term.signedFileUrl));
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      } catch (err) {
        console.warn('Erro ao remover arquivo assinado físico do termo excluído:', err);
      }
    }

    await prisma.responsibilityTerm.delete({ where: { id } });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting responsibility term:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
