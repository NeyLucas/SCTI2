import { Response } from 'express';
import { AuthRequest } from '../middlewares/authMiddleware';
import { sanitizeFilename } from '../middlewares/uploadMiddleware';
import { prisma } from '../server';
import { parseLocalDate } from '../utils/dateHelper';
import fs from 'fs';
import path from 'path';

// Helper para calcular status dinâmico com base na data de fim
function calculateEffectiveStatus(contract: { status: string; endDate: Date | null }) {
  if (contract.status === 'CANCELLED') return 'CANCELLED';
  if (!contract.endDate) return 'ACTIVE';

  const now = new Date();
  now.setHours(0, 0, 0, 0);

  const end = new Date(contract.endDate);
  end.setHours(0, 0, 0, 0);

  const diffTime = end.getTime() - now.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return 'EXPIRED';
  } else if (diffDays <= 30) {
    return 'EXPIRING';
  }
  return 'ACTIVE';
}

function getClientIp(req: AuthRequest): string | null {
  const forwarded = req.headers['x-forwarded-for'];
  if (Array.isArray(forwarded)) {
    return forwarded[0] ? forwarded[0].split(',')[0].trim() : null;
  }
  if (typeof forwarded === 'string') {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || null;
}

export const getContracts = async (req: AuthRequest, res: Response) => {
  try {
    const { search, status, billingCycle, category } = req.query;

    const where: any = {};

    if (search && typeof search === 'string') {
      const q = search.trim();
      where.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { provider: { contains: q, mode: 'insensitive' } },
        { contractNumber: { contains: q, mode: 'insensitive' } },
        { notes: { contains: q, mode: 'insensitive' } },
        { category: { contains: q, mode: 'insensitive' } },
      ];
    }

    if (billingCycle && (billingCycle === 'MONTHLY' || billingCycle === 'YEARLY')) {
      where.billingCycle = billingCycle;
    }

    if (category && typeof category === 'string' && category !== 'ALL') {
      where.category = category;
    }

    const contracts = await prisma.contract.findMany({
      where,
      include: {
        createdBy: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
          },
        },
        _count: {
          select: { logs: true },
        },
      },
      orderBy: [
        { status: 'asc' },
        { createdAt: 'desc' },
      ],
    });

    const mapped = contracts.map(contract => {
      const effectiveStatus = calculateEffectiveStatus(contract);
      return {
        ...contract,
        effectiveStatus,
      };
    });

    const filtered = status && typeof status === 'string' && status !== 'ALL'
      ? mapped.filter(c => c.effectiveStatus === status || c.status === status)
      : mapped;

    return res.json(filtered);
  } catch (error) {
    console.error('Erro ao buscar contratos:', error);
    return res.status(500).json({ error: 'Erro ao buscar contratos' });
  }
};

export const getContractStats = async (req: AuthRequest, res: Response) => {
  try {
    const contracts = await prisma.contract.findMany();

    let totalMonthlyAmount = 0;
    let totalYearlyAmount = 0;
    let activeCount = 0;
    let expiringCount = 0;
    let expiredCount = 0;

    contracts.forEach(contract => {
      const effStatus = calculateEffectiveStatus(contract);
      if (effStatus === 'ACTIVE' || effStatus === 'EXPIRING') {
        activeCount++;
        totalMonthlyAmount += contract.monthlyAmount;
        totalYearlyAmount += contract.yearlyAmount;
      }
      if (effStatus === 'EXPIRING') {
        expiringCount++;
      }
      if (effStatus === 'EXPIRED') {
        expiredCount++;
      }
    });

    return res.json({
      totalContracts: contracts.length,
      activeCount,
      expiringCount,
      expiredCount,
      totalMonthlyAmount: Number(totalMonthlyAmount.toFixed(2)),
      totalYearlyAmount: Number(totalYearlyAmount.toFixed(2)),
    });
  } catch (error) {
    console.error('Erro ao calcular estatísticas de contratos:', error);
    return res.status(500).json({ error: 'Erro ao obter estatísticas' });
  }
};

export const getContractById = async (req: AuthRequest, res: Response) => {
  try {
    const id = String(req.params.id);

    const contract = await prisma.contract.findUnique({
      where: { id },
      include: {
        createdBy: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
          },
        },
        logs: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                avatar: true,
                email: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!contract) {
      return res.status(404).json({ error: 'Contrato não encontrado' });
    }

    return res.json({
      ...contract,
      effectiveStatus: calculateEffectiveStatus(contract),
    });
  } catch (error) {
    console.error('Erro ao buscar contrato:', error);
    return res.status(500).json({ error: 'Erro ao buscar contrato' });
  }
};

export const getContractLogs = async (req: AuthRequest, res: Response) => {
  try {
    const logs = await prisma.auditLog.findMany({
      where: { entity: 'Contract' },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
          },
        },
        contract: {
          select: {
            id: true,
            title: true,
            provider: true,
            contractNumber: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return res.json(logs);
  } catch (error) {
    console.error('Erro ao buscar logs de contratos:', error);
    return res.status(500).json({ error: 'Erro ao buscar logs de auditoria' });
  }
};

export const createContract = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    const {
      title,
      provider,
      contractNumber,
      category,
      billingCycle,
      amount,
      startDate,
      endDate,
      status,
      notes,
    } = req.body;

    if (!title || !provider) {
      return res.status(400).json({ error: 'Título do contrato e fornecedor são obrigatórios.' });
    }

    const numAmount = Number(amount);
    if (isNaN(numAmount) || numAmount < 0) {
      return res.status(400).json({ error: 'Valor do contrato inválido.' });
    }

    const cycle = billingCycle === 'YEARLY' ? 'YEARLY' : 'MONTHLY';

    let monthlyAmount: number;
    let yearlyAmount: number;

    if (cycle === 'YEARLY') {
      monthlyAmount = Math.round((numAmount / 12) * 100) / 100;
      yearlyAmount = numAmount;
    } else {
      monthlyAmount = numAmount;
      yearlyAmount = Math.round((numAmount * 12) * 100) / 100;
    }

    let fileUrl: string | null = null;
    let fileName: string | null = null;
    let fileSize: number | null = null;
    let fileType: string | null = null;

    if (req.file) {
      fileUrl = `/uploads/contracts/${req.file.filename}`;
      fileName = sanitizeFilename(req.file.originalname);
      fileSize = req.file.size;
      fileType = req.file.mimetype;
    }

    const parsedStartDate = parseLocalDate(startDate);
    const parsedEndDate = endDate ? parseLocalDate(endDate) : null;

    const contract = await prisma.contract.create({
      data: {
        title: String(title).trim(),
        provider: String(provider).trim(),
        contractNumber: contractNumber ? String(contractNumber).trim() : null,
        category: category ? String(category).trim() : null,
        billingCycle: cycle,
        amount: numAmount,
        monthlyAmount,
        yearlyAmount,
        startDate: parsedStartDate,
        endDate: parsedEndDate,
        status: status || 'ACTIVE',
        notes: notes ? String(notes).trim() : null,
        fileUrl,
        fileName,
        fileSize,
        fileType,
        createdById: userId || null,
      },
      include: {
        createdBy: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
          },
        },
      },
    });

    const ipAddress = getClientIp(req);
    await prisma.auditLog.create({
      data: {
        action: 'CREATE',
        entity: 'Contract',
        entityId: contract.id,
        contractId: contract.id,
        userId: userId || null,
        ipAddress,
        details: JSON.stringify({
          title: contract.title,
          provider: contract.provider,
          contractNumber: contract.contractNumber,
          category: contract.category,
          billingCycle: contract.billingCycle,
          amount: contract.amount,
          monthlyAmount: contract.monthlyAmount,
          yearlyAmount: contract.yearlyAmount,
          startDate: contract.startDate,
          endDate: contract.endDate,
          fileName: contract.fileName,
        }),
      },
    });

    return res.status(201).json({
      ...contract,
      effectiveStatus: calculateEffectiveStatus(contract),
    });
  } catch (error) {
    console.error('Erro ao criar contrato:', error);
    return res.status(500).json({ error: 'Erro ao salvar contrato' });
  }
};

export const updateContract = async (req: AuthRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    const userId = req.user?.userId;

    const existing = await prisma.contract.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: 'Contrato não encontrado' });
    }

    const {
      title,
      provider,
      contractNumber,
      category,
      billingCycle,
      amount,
      startDate,
      endDate,
      status,
      notes,
      removeFile,
    } = req.body;

    const updateData: any = {};

    if (title !== undefined) updateData.title = String(title).trim();
    if (provider !== undefined) updateData.provider = String(provider).trim();
    if (contractNumber !== undefined) updateData.contractNumber = contractNumber ? String(contractNumber).trim() : null;
    if (category !== undefined) updateData.category = category ? String(category).trim() : null;
    if (status !== undefined) updateData.status = status;
    if (notes !== undefined) updateData.notes = notes ? String(notes).trim() : null;

    if (startDate !== undefined) {
      updateData.startDate = parseLocalDate(startDate);
    }
    if (endDate !== undefined) {
      updateData.endDate = endDate ? parseLocalDate(endDate) : null;
    }

    const cycle = billingCycle !== undefined ? (billingCycle === 'YEARLY' ? 'YEARLY' : 'MONTHLY') : existing.billingCycle;
    updateData.billingCycle = cycle;

    const numAmount = amount !== undefined ? Number(amount) : existing.amount;
    if (!isNaN(numAmount) && numAmount >= 0) {
      updateData.amount = numAmount;
      if (cycle === 'YEARLY') {
        updateData.monthlyAmount = Math.round((numAmount / 12) * 100) / 100;
        updateData.yearlyAmount = numAmount;
      } else {
        updateData.monthlyAmount = numAmount;
        updateData.yearlyAmount = Math.round((numAmount * 12) * 100) / 100;
      }
    }

    if (req.file) {
      if (existing.fileUrl) {
        const oldFilePath = path.join(__dirname, '../../uploads/contracts', path.basename(existing.fileUrl));
        if (fs.existsSync(oldFilePath)) {
          try {
            fs.unlinkSync(oldFilePath);
          } catch (e) {
            console.error('Erro ao excluir anexo antigo de contrato:', e);
          }
        }
      }
      updateData.fileUrl = `/uploads/contracts/${req.file.filename}`;
      updateData.fileName = sanitizeFilename(req.file.originalname);
      updateData.fileSize = req.file.size;
      updateData.fileType = req.file.mimetype;
    } else if (removeFile === 'true' || removeFile === true) {
      if (existing.fileUrl) {
        const oldFilePath = path.join(__dirname, '../../uploads/contracts', path.basename(existing.fileUrl));
        if (fs.existsSync(oldFilePath)) {
          try {
            fs.unlinkSync(oldFilePath);
          } catch (e) {
            console.error('Erro ao excluir anexo de contrato:', e);
          }
        }
      }
      updateData.fileUrl = null;
      updateData.fileName = null;
      updateData.fileSize = null;
      updateData.fileType = null;
    }

    const updated = await prisma.contract.update({
      where: { id },
      data: updateData,
      include: {
        createdBy: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
          },
        },
      },
    });

    const ipAddress = getClientIp(req);
    await prisma.auditLog.create({
      data: {
        action: 'UPDATE',
        entity: 'Contract',
        entityId: id,
        contractId: id,
        userId: userId || null,
        ipAddress,
        details: JSON.stringify({
          updatedFields: Object.keys(updateData),
          title: updated.title,
          provider: updated.provider,
          amount: updated.amount,
          billingCycle: updated.billingCycle,
          fileName: updated.fileName,
        }),
      },
    });

    return res.json({
      ...updated,
      effectiveStatus: calculateEffectiveStatus(updated),
    });
  } catch (error) {
    console.error('Erro ao atualizar contrato:', error);
    return res.status(500).json({ error: 'Erro ao atualizar contrato' });
  }
};

export const deleteContract = async (req: AuthRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    const userId = req.user?.userId;

    const contract = await prisma.contract.findUnique({ where: { id } });
    if (!contract) {
      return res.status(404).json({ error: 'Contrato não encontrado' });
    }

    if (contract.fileUrl) {
      const filePath = path.join(__dirname, '../../uploads/contracts', path.basename(contract.fileUrl));
      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch (e) {
          console.error('Erro ao excluir arquivo físico de contrato:', e);
        }
      }
    }

    const ipAddress = getClientIp(req);
    await prisma.auditLog.create({
      data: {
        action: 'DELETE',
        entity: 'Contract',
        entityId: id,
        contractId: null,
        userId: userId || null,
        ipAddress,
        details: JSON.stringify({
          title: contract.title,
          provider: contract.provider,
          contractNumber: contract.contractNumber,
          category: contract.category,
          amount: contract.amount,
          billingCycle: contract.billingCycle,
          fileName: contract.fileName,
          deletedAt: new Date(),
        }),
      },
    });

    await prisma.contract.delete({ where: { id } });

    return res.json({ success: true, message: 'Contrato excluído com sucesso' });
  } catch (error) {
    console.error('Erro ao excluir contrato:', error);
    return res.status(500).json({ error: 'Erro ao excluir contrato' });
  }
};

export const logContractDownload = async (req: AuthRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    const userId = req.user?.userId;

    const contract = await prisma.contract.findUnique({ where: { id } });
    if (!contract) {
      return res.status(404).json({ error: 'Contrato não encontrado' });
    }

    const ipAddress = getClientIp(req);
    await prisma.auditLog.create({
      data: {
        action: 'DOWNLOAD',
        entity: 'Contract',
        entityId: id,
        contractId: id,
        userId: userId || null,
        ipAddress,
        details: JSON.stringify({
          contractTitle: contract.title,
          provider: contract.provider,
          fileName: contract.fileName,
          downloadedAt: new Date(),
        }),
      },
    });

    return res.json({ success: true });
  } catch (error) {
    console.error('Erro ao registrar log de download de contrato:', error);
    return res.status(500).json({ error: 'Erro ao registrar log de download' });
  }
};
