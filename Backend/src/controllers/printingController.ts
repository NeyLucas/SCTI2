import { Response } from 'express';
import { z } from 'zod';
import { prisma } from '../server';
import { AuthRequest } from '../middlewares/authMiddleware';

const PAGE_PRICE_SETTING_KEY = 'PRINTING_PAGE_PRICE';
const DEFAULT_PAGE_PRICE = 0.03;
const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function roundUnitPrice(value: number): number {
  return Math.round((value + Number.EPSILON) * 10000) / 10000;
}

function getSafeClientIp(req: AuthRequest): string {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

async function getPageUnitPrice(): Promise<number> {
  const setting = await prisma.appSetting.findUnique({
    where: { key: PAGE_PRICE_SETTING_KEY },
  });
  if (!setting?.value) return DEFAULT_PAGE_PRICE;
  const parsed = Number(String(setting.value).replace(',', '.'));
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_PAGE_PRICE;
  return roundUnitPrice(parsed);
}

interface SectorSummaryItem {
  sector: string;
  pages: number;
  consumptionTotal: number;
  comandaTotal: number;
  total: number;
  sharePct: number;
}

function buildSectorSummary(
  entries: Array<{
    type: string;
    sector: string;
    consumption: number | null;
    amount: number;
  }>
): SectorSummaryItem[] {
  const map = new Map<
    string,
    { sector: string; pages: number; consumptionTotal: number; comandaTotal: number; total: number }
  >();

  let grandTotal = 0;

  for (const entry of entries) {
    const key = entry.sector.trim() || 'Sem setor';
    const current = map.get(key) || {
      sector: key,
      pages: 0,
      consumptionTotal: 0,
      comandaTotal: 0,
      total: 0,
    };

    const amt = roundCurrency(entry.amount);
    if (entry.type === 'CONSUMPTION') {
      current.pages += entry.consumption || 0;
      current.consumptionTotal = roundCurrency(current.consumptionTotal + amt);
    } else {
      current.comandaTotal = roundCurrency(current.comandaTotal + amt);
    }
    current.total = roundCurrency(current.consumptionTotal + current.comandaTotal);
    grandTotal = roundCurrency(grandTotal + amt);
    map.set(key, current);
  }

  return Array.from(map.values())
    .map((item) => ({
      ...item,
      sharePct: grandTotal > 0 ? roundCurrency((item.total / grandTotal) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total || a.sector.localeCompare(b.sector, 'pt-BR'));
}

type DbClient = Pick<typeof prisma, 'printingEntry'>;

async function getLastReadingsBeforeMonth(
  db: DbClient,
  referenceMonth: string
): Promise<Map<string, { reading: number; referenceMonth: string }>> {
  const previousEntries = await db.printingEntry.findMany({
    where: {
      type: 'CONSUMPTION',
      printerId: { not: null },
      currentReading: { not: null },
      batch: {
        referenceMonth: { lt: referenceMonth },
      },
    },
    select: {
      printerId: true,
      currentReading: true,
      batch: {
        select: { referenceMonth: true },
      },
    },
    orderBy: [{ batch: { referenceMonth: 'desc' } }, { createdAt: 'desc' }],
  });

  const result = new Map<string, { reading: number; referenceMonth: string }>();
  for (const row of previousEntries) {
    if (!row.printerId || row.currentReading === null) continue;
    if (!result.has(row.printerId)) {
      result.set(row.printerId, {
        reading: row.currentReading,
        referenceMonth: row.batch.referenceMonth,
      });
    }
  }
  return result;
}

async function writeAuditLog(
  req: AuthRequest,
  action: string,
  entity: string,
  entityId: string | null,
  details: Record<string, unknown>
) {
  try {
    await prisma.auditLog.create({
      data: {
        action,
        entity,
        entityId,
        userId: req.user?.userId || null,
        ipAddress: getSafeClientIp(req),
        details: JSON.stringify(details),
      },
    });
  } catch (err) {
    console.warn('Falha ao registrar AuditLog de impressões:', err);
  }
}

const configSchema = z.object({
  pageUnitPrice: z.preprocess(
    (v) => (typeof v === 'string' ? Number(v.replace(',', '.')) : v),
    z
      .number()
      .finite('Valor por página inválido.')
      .min(0.0001, 'Valor por página deve ser maior que zero.')
      .max(1000, 'Valor por página máximo permitido é R$ 1.000,00.')
  ),
});

const printerSchema = z.object({
  name: z.string().trim().min(1, 'Nome da impressora é obrigatório.').max(120),
  serialNumber: z.string().trim().min(1, 'Nº de série é obrigatório.').max(80),
  sector: z.string().trim().min(1, 'Setor é obrigatório.').max(80),
  active: z.boolean().optional(),
});

const consumptionEntrySchema = z.object({
  type: z.literal('CONSUMPTION'),
  printerId: z.string().uuid('Impressora inválida.'),
  previousReading: z.number().int('Leitura anterior deve ser inteira.').min(0).optional(),
  currentReading: z.number().int('Leitura atual deve ser inteira.').min(0),
});

const comandaEntrySchema = z.object({
  type: z.literal('COMANDA'),
  label: z.string().trim().min(1, 'Nome / comanda é obrigatório.').max(150),
  consumptionType: z.string().trim().min(1, 'Tipo de consumo é obrigatório.').max(100),
  sector: z.string().trim().min(1, 'Setor é obrigatório.').max(80),
  amount: z
    .number()
    .finite('Valor inválido.')
    .positive('Valor da comanda deve ser maior que zero.')
    .max(10_000_000, 'Valor da comanda excede o limite permitido.'),
});

const createBatchSchema = z.object({
  referenceMonth: z.string().regex(MONTH_REGEX, 'Mês de referência inválido (formato YYYY-MM).'),
  notes: z.string().trim().max(500, 'Observação deve ter no máximo 500 caracteres.').optional().nullable(),
  entries: z
    .array(z.discriminatedUnion('type', [consumptionEntrySchema, comandaEntrySchema]))
    .min(1, 'Adicione pelo menos um registro ao lançamento.')
    .max(300, 'Limite máximo de 300 registros por lançamento mensal.'),
});

export const getPrintingConfig = async (_req: AuthRequest, res: Response) => {
  const pageUnitPrice = await getPageUnitPrice();
  return res.json({ pageUnitPrice });
};

export const updatePrintingConfig = async (req: AuthRequest, res: Response) => {
  const parsed = configSchema.parse(req.body);
  const previousPrice = await getPageUnitPrice();
  const nextPrice = roundUnitPrice(parsed.pageUnitPrice);

  await prisma.appSetting.upsert({
    where: { key: PAGE_PRICE_SETTING_KEY },
    update: {
      value: String(nextPrice),
      description: 'Valor padrão de custo por página impressa (R$)',
    },
    create: {
      key: PAGE_PRICE_SETTING_KEY,
      value: String(nextPrice),
      description: 'Valor padrão de custo por página impressa (R$)',
    },
  });

  await writeAuditLog(req, 'UPDATE', 'PrintingConfig', PAGE_PRICE_SETTING_KEY, {
    previousPrice,
    nextPrice,
  });

  return res.json({ pageUnitPrice: nextPrice });
};

export const getPrintingSectors = async (_req: AuthRequest, res: Response) => {
  const [departments, printers, entries] = await Promise.all([
    prisma.department.findMany({ select: { name: true } }),
    prisma.printer.findMany({ select: { sector: true }, distinct: ['sector'] }),
    prisma.printingEntry.findMany({ select: { sector: true }, distinct: ['sector'] }),
  ]);

  const seen = new Map<string, string>();
  for (const raw of [
    ...departments.map((d) => d.name),
    ...printers.map((p) => p.sector),
    ...entries.map((e) => e.sector),
  ]) {
    const trimmed = (raw || '').trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) seen.set(key, trimmed);
  }

  const sectors = Array.from(seen.values()).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  return res.json(sectors);
};

export const getPrinters = async (req: AuthRequest, res: Response) => {
  const refMonth =
    typeof req.query.referenceMonth === 'string' && MONTH_REGEX.test(req.query.referenceMonth)
      ? req.query.referenceMonth
      : null;

  const printers = await prisma.printer.findMany({
    include: {
      _count: {
        select: { entries: true },
      },
    },
    orderBy: [{ active: 'desc' }, { name: 'asc' }],
  });

  const lastReadings = refMonth
    ? await getLastReadingsBeforeMonth(prisma, refMonth)
    : new Map<string, { reading: number; referenceMonth: string }>();

  const payload = printers.map((p) => {
    const prev = lastReadings.get(p.id);
    return {
      id: p.id,
      name: p.name,
      serialNumber: p.serialNumber,
      sector: p.sector,
      active: p.active,
      entriesCount: p._count.entries,
      lastReading: prev ? prev.reading : null,
      lastReadingMonth: prev ? prev.referenceMonth : null,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    };
  });

  return res.json(payload);
};

export const createPrinter = async (req: AuthRequest, res: Response) => {
  const parsed = printerSchema.parse(req.body);

  const duplicate = await prisma.printer.findFirst({
    where: {
      serialNumber: {
        equals: parsed.serialNumber,
        mode: 'insensitive',
      },
    },
  });

  if (duplicate) {
    return res.status(409).json({ error: 'Já existe uma impressora cadastrada com este nº de série.' });
  }

  const created = await prisma.printer.create({
    data: {
      name: parsed.name,
      serialNumber: parsed.serialNumber,
      sector: parsed.sector,
      active: parsed.active ?? true,
    },
    include: {
      _count: { select: { entries: true } },
    },
  });

  await writeAuditLog(req, 'CREATE', 'Printer', created.id, {
    name: created.name,
    serialNumber: created.serialNumber,
    sector: created.sector,
  });

  return res.status(201).json({
    ...created,
    entriesCount: created._count.entries,
  });
};

export const updatePrinter = async (req: AuthRequest, res: Response) => {
  const id = String(req.params.id);
  const parsed = printerSchema.parse(req.body);

  const existing = await prisma.printer.findUnique({ where: { id } });
  if (!existing) {
    return res.status(404).json({ error: 'Impressora não encontrada.' });
  }

  const duplicate = await prisma.printer.findFirst({
    where: {
      id: { not: id },
      serialNumber: {
        equals: parsed.serialNumber,
        mode: 'insensitive',
      },
    },
  });

  if (duplicate) {
    return res.status(409).json({ error: 'Já existe outra impressora com este nº de série.' });
  }

  const updated = await prisma.printer.update({
    where: { id },
    data: {
      name: parsed.name,
      serialNumber: parsed.serialNumber,
      sector: parsed.sector,
      ...(parsed.active !== undefined ? { active: parsed.active } : {}),
    },
    include: {
      _count: { select: { entries: true } },
    },
  });

  await writeAuditLog(req, 'UPDATE', 'Printer', updated.id, {
    before: { name: existing.name, serialNumber: existing.serialNumber, sector: existing.sector, active: existing.active },
    after: { name: updated.name, serialNumber: updated.serialNumber, sector: updated.sector, active: updated.active },
  });

  return res.json({
    ...updated,
    entriesCount: updated._count.entries,
  });
};

export const togglePrinterStatus = async (req: AuthRequest, res: Response) => {
  const id = String(req.params.id);

  const existing = await prisma.printer.findUnique({ where: { id } });
  if (!existing) {
    return res.status(404).json({ error: 'Impressora não encontrada.' });
  }

  const updated = await prisma.printer.update({
    where: { id },
    data: { active: !existing.active },
    include: {
      _count: { select: { entries: true } },
    },
  });

  await writeAuditLog(req, 'UPDATE', 'Printer', updated.id, {
    action: updated.active ? 'ACTIVATE' : 'DEACTIVATE',
    serialNumber: updated.serialNumber,
    active: updated.active,
  });

  return res.json({
    ...updated,
    entriesCount: updated._count.entries,
  });
};

export const deletePrinter = async (req: AuthRequest, res: Response) => {
  const id = String(req.params.id);

  const existing = await prisma.printer.findUnique({
    where: { id },
    include: {
      _count: { select: { entries: true } },
    },
  });

  if (!existing) {
    return res.status(404).json({ error: 'Impressora não encontrada.' });
  }

  if (existing._count.entries > 0) {
    return res.status(400).json({
      error: 'Esta impressora possui lançamentos no histórico e não pode ser excluída. Desative-a para preservá-la.',
    });
  }

  await prisma.printer.delete({ where: { id } });

  await writeAuditLog(req, 'DELETE', 'Printer', id, {
    name: existing.name,
    serialNumber: existing.serialNumber,
    sector: existing.sector,
  });

  return res.json({ success: true });
};

export const getMonthlyBatches = async (_req: AuthRequest, res: Response) => {
  const batches = await prisma.printingMonthlyBatch.findMany({
    orderBy: { referenceMonth: 'desc' },
    include: {
      createdBy: {
        select: { id: true, name: true, avatar: true },
      },
      entries: {
        select: { type: true },
      },
    },
  });

  const payload = batches.map((batch) => {
    let consumptionCount = 0;
    let comandaCount = 0;
    for (const e of batch.entries) {
      if (e.type === 'CONSUMPTION') consumptionCount++;
      else comandaCount++;
    }
    return {
      id: batch.id,
      referenceMonth: batch.referenceMonth,
      pageUnitPrice: batch.pageUnitPrice,
      notes: batch.notes,
      totalPages: batch.totalPages,
      consumptionTotal: batch.consumptionTotal,
      comandaTotal: batch.comandaTotal,
      grandTotal: batch.grandTotal,
      consumptionCount,
      comandaCount,
      totalEntries: batch.entries.length,
      createdBy: batch.createdBy,
      createdAt: batch.createdAt,
      updatedAt: batch.updatedAt,
    };
  });

  return res.json(payload);
};

export const getMonthStatus = async (req: AuthRequest, res: Response) => {
  const referenceMonth = String(req.params.month || '');
  if (!MONTH_REGEX.test(referenceMonth)) {
    return res.status(400).json({ error: 'Mês de referência inválido (formato YYYY-MM).' });
  }

  const [existing, pageUnitPrice, lastReadings] = await Promise.all([
    prisma.printingMonthlyBatch.findUnique({
      where: { referenceMonth },
      include: {
        createdBy: { select: { id: true, name: true, avatar: true } },
        _count: { select: { entries: true } },
      },
    }),
    getPageUnitPrice(),
    getLastReadingsBeforeMonth(prisma, referenceMonth),
  ]);

  const lastReadingsByPrinter: Record<string, { reading: number; referenceMonth: string }> = {};
  lastReadings.forEach((value, key) => {
    lastReadingsByPrinter[key] = value;
  });

  return res.json({
    referenceMonth,
    exists: Boolean(existing),
    batchId: existing?.id || null,
    batchSummary: existing
      ? {
          id: existing.id,
          referenceMonth: existing.referenceMonth,
          pageUnitPrice: existing.pageUnitPrice,
          notes: existing.notes,
          totalPages: existing.totalPages,
          consumptionTotal: existing.consumptionTotal,
          comandaTotal: existing.comandaTotal,
          grandTotal: existing.grandTotal,
          totalEntries: existing._count.entries,
          createdBy: existing.createdBy,
          createdAt: existing.createdAt,
        }
      : null,
    pageUnitPrice,
    lastReadingsByPrinter,
  });
};

export const getMonthlyBatchById = async (req: AuthRequest, res: Response) => {
  const id = String(req.params.id);

  const batch = await prisma.printingMonthlyBatch.findUnique({
    where: { id },
    include: {
      createdBy: { select: { id: true, name: true, avatar: true } },
      entries: {
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      },
    },
  });

  if (!batch) {
    return res.status(404).json({ error: 'Lançamento mensal não encontrado.' });
  }

  return res.json({
    ...batch,
    sectorSummary: buildSectorSummary(batch.entries),
  });
};

export const createMonthlyBatch = async (req: AuthRequest, res: Response) => {
  const parsed = createBatchSchema.parse(req.body);

  // Bloqueia impressora duplicada no mesmo lançamento
  const seenPrinters = new Set<string>();
  for (const entry of parsed.entries) {
    if (entry.type === 'CONSUMPTION') {
      if (seenPrinters.has(entry.printerId)) {
        return res.status(400).json({
          error: 'Não é permitido lançar a mesma impressora mais de uma vez no mesmo mês.',
        });
      }
      seenPrinters.add(entry.printerId);
    }
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.printingMonthlyBatch.findUnique({
        where: { referenceMonth: parsed.referenceMonth },
        select: { id: true },
      });

      if (existing) {
        return {
          status: 409 as const,
          error: `Já existe um lançamento salvo para ${parsed.referenceMonth}. Exclua-o no Histórico para lançar novamente.`,
        };
      }

      const setting = await tx.appSetting.findUnique({
        where: { key: PAGE_PRICE_SETTING_KEY },
      });
      const parsedPrice = setting?.value ? Number(String(setting.value).replace(',', '.')) : NaN;
      const pageUnitPrice =
        Number.isFinite(parsedPrice) && parsedPrice > 0
          ? roundUnitPrice(parsedPrice)
          : DEFAULT_PAGE_PRICE;

      const printerIds = Array.from(seenPrinters);
      const printers =
        printerIds.length > 0
          ? await tx.printer.findMany({ where: { id: { in: printerIds } } })
          : [];
      const printerMap = new Map(printers.map((p) => [p.id, p]));

      const lastReadings =
        printerIds.length > 0
          ? await getLastReadingsBeforeMonth(tx, parsed.referenceMonth)
          : new Map<string, { reading: number; referenceMonth: string }>();

      let totalPages = 0;
      let consumptionTotal = 0;
      let comandaTotal = 0;

      const entriesData: Array<{
        type: 'CONSUMPTION' | 'COMANDA';
        printerId: string | null;
        label: string;
        sector: string;
        serialNumber: string | null;
        consumptionType: string | null;
        previousReading: number | null;
        currentReading: number | null;
        consumption: number | null;
        unitPrice: number | null;
        amount: number;
        sortOrder: number;
      }> = [];

      for (let i = 0; i < parsed.entries.length; i++) {
        const entry = parsed.entries[i];

        if (entry.type === 'CONSUMPTION') {
          const printer = printerMap.get(entry.printerId);
          if (!printer) {
            return {
              status: 400 as const,
              error: 'Uma das impressoras selecionadas não foi encontrada.',
            };
          }
          if (!printer.active) {
            return {
              status: 400 as const,
              error: `A impressora "${printer.name}" está desativada e não pode receber lançamento.`,
            };
          }

          const storedPrev = lastReadings.get(printer.id);
          let previousReading: number;

          if (storedPrev) {
            if (
              entry.previousReading !== undefined &&
              entry.previousReading !== storedPrev.reading
            ) {
              return {
                status: 400 as const,
                error: `A leitura anterior da impressora "${printer.name}" está travada em ${storedPrev.reading} (ref. ${storedPrev.referenceMonth}).`,
              };
            }
            previousReading = storedPrev.reading;
          } else {
            if (entry.previousReading === undefined) {
              return {
                status: 400 as const,
                error: `Informe a leitura anterior da impressora "${printer.name}".`,
              };
            }
            previousReading = entry.previousReading;
          }

          if (entry.currentReading < previousReading) {
            return {
              status: 400 as const,
              error: `Leitura anterior (${previousReading}) não pode ser maior que a leitura atual (${entry.currentReading}) na impressora "${printer.name}".`,
            };
          }

          const consumption = entry.currentReading - previousReading;
          const amount = roundCurrency(consumption * pageUnitPrice);

          totalPages += consumption;
          consumptionTotal = roundCurrency(consumptionTotal + amount);

          entriesData.push({
            type: 'CONSUMPTION',
            printerId: printer.id,
            label: printer.name,
            sector: printer.sector,
            serialNumber: printer.serialNumber,
            consumptionType: null,
            previousReading,
            currentReading: entry.currentReading,
            consumption,
            unitPrice: pageUnitPrice,
            amount,
            sortOrder: i,
          });
        } else {
          const amount = roundCurrency(entry.amount);
          comandaTotal = roundCurrency(comandaTotal + amount);

          entriesData.push({
            type: 'COMANDA',
            printerId: null,
            label: entry.label,
            sector: entry.sector,
            serialNumber: null,
            consumptionType: entry.consumptionType,
            previousReading: null,
            currentReading: null,
            consumption: null,
            unitPrice: null,
            amount,
            sortOrder: i,
          });
        }
      }

      const grandTotal = roundCurrency(consumptionTotal + comandaTotal);

      const batch = await tx.printingMonthlyBatch.create({
        data: {
          referenceMonth: parsed.referenceMonth,
          pageUnitPrice,
          notes: parsed.notes?.trim() || null,
          totalPages,
          consumptionTotal,
          comandaTotal,
          grandTotal,
          createdById: req.user?.userId || null,
          entries: {
            create: entriesData,
          },
        },
        include: {
          createdBy: { select: { id: true, name: true, avatar: true } },
          entries: {
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          },
        },
      });

      return { status: 201 as const, batch };
    });

    if (result.status !== 201) {
      return res.status(result.status).json({ error: result.error });
    }

    await writeAuditLog(req, 'CREATE', 'PrintingMonthlyBatch', result.batch.id, {
      referenceMonth: result.batch.referenceMonth,
      pageUnitPrice: result.batch.pageUnitPrice,
      entriesCount: result.batch.entries.length,
      totalPages: result.batch.totalPages,
      grandTotal: result.batch.grandTotal,
    });

    return res.status(201).json({
      ...result.batch,
      sectorSummary: buildSectorSummary(result.batch.entries),
    });
  } catch (err: any) {
    if (err?.code === 'P2002') {
      return res.status(409).json({
        error: `Já existe um lançamento salvo para ${parsed.referenceMonth}.`,
      });
    }
    throw err;
  }
};

export const deleteMonthlyBatch = async (req: AuthRequest, res: Response) => {
  const id = String(req.params.id);

  const existing = await prisma.printingMonthlyBatch.findUnique({
    where: { id },
    include: { _count: { select: { entries: true } } },
  });

  if (!existing) {
    return res.status(404).json({ error: 'Lançamento mensal não encontrado.' });
  }

  await prisma.printingMonthlyBatch.delete({ where: { id } });

  await writeAuditLog(req, 'DELETE', 'PrintingMonthlyBatch', id, {
    referenceMonth: existing.referenceMonth,
    entriesCount: existing._count.entries,
    totalPages: existing.totalPages,
    grandTotal: existing.grandTotal,
  });

  return res.json({ success: true });
};
