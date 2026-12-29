import { api } from '@/lib/api';

export type PrintingRecordType = 'CONSUMPTION' | 'COMANDA';

export interface PrinterItem {
  id: string;
  name: string;
  serialNumber: string;
  sector: string;
  active: boolean;
  entriesCount: number;
  lastReading?: number | null;
  lastReadingMonth?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PrintingDraftEntry {
  draftId: string;
  type: PrintingRecordType;
  printerId?: string;
  label: string;
  sector: string;
  serialNumber?: string | null;
  consumptionType?: string | null;
  previousReading?: number | null;
  previousReadingLocked?: boolean;
  previousReadingMonth?: string | null;
  currentReading?: number | null;
  consumption?: number | null;
  amount: number;
}

export interface PrintingEntry {
  id: string;
  batchId: string;
  type: PrintingRecordType;
  printerId?: string | null;
  label: string;
  sector: string;
  serialNumber?: string | null;
  consumptionType?: string | null;
  previousReading?: number | null;
  currentReading?: number | null;
  consumption?: number | null;
  unitPrice?: number | null;
  amount: number;
  sortOrder: number;
  createdAt: string;
}

export interface PrintingSectorSummary {
  sector: string;
  pages: number;
  consumptionTotal: number;
  comandaTotal: number;
  total: number;
  sharePct: number;
}

export interface PrintingMonthlyBatchSummary {
  id: string;
  referenceMonth: string;
  pageUnitPrice: number;
  notes?: string | null;
  totalPages: number;
  consumptionTotal: number;
  comandaTotal: number;
  grandTotal: number;
  consumptionCount: number;
  comandaCount: number;
  totalEntries: number;
  createdBy?: { id: string; name: string; avatar?: string | null } | null;
  createdAt: string;
  updatedAt: string;
}

export interface PrintingMonthlyBatchDetail {
  id: string;
  referenceMonth: string;
  pageUnitPrice: number;
  notes?: string | null;
  totalPages: number;
  consumptionTotal: number;
  comandaTotal: number;
  grandTotal: number;
  createdBy?: { id: string; name: string; avatar?: string | null } | null;
  createdAt: string;
  updatedAt: string;
  entries: PrintingEntry[];
  sectorSummary: PrintingSectorSummary[];
}

export interface PrintingMonthStatus {
  referenceMonth: string;
  exists: boolean;
  batchId: string | null;
  batchSummary: Omit<PrintingMonthlyBatchSummary, 'consumptionCount' | 'comandaCount' | 'updatedAt'> | null;
  pageUnitPrice: number;
  lastReadingsByPrinter: Record<string, { reading: number; referenceMonth: string }>;
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatReferenceMonth(refMonth: string): string {
  const [y, m] = (refMonth || '').split('-');
  if (!y || !m) return refMonth;
  const monthNames = [
    'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
    'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
  ];
  const idx = Number(m) - 1;
  if (idx < 0 || idx > 11) return refMonth;
  return `${monthNames[idx]}/${y}`;
}

export function formatReferenceMonthLong(refMonth: string): string {
  const [y, m] = (refMonth || '').split('-');
  if (!y || !m) return refMonth;
  const monthNames = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
  ];
  const idx = Number(m) - 1;
  if (idx < 0 || idx > 11) return refMonth;
  return `${monthNames[idx]} de ${y}`;
}

export function formatUnitPrice(price: number): string {
  const num = Number.isFinite(price) ? price : 0;
  return num.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });
}

export const printingService = {
  async getConfig(): Promise<{ pageUnitPrice: number }> {
    const res = await api.get('/printing/config');
    return res.data;
  },

  async updateConfig(pageUnitPrice: number): Promise<{ pageUnitPrice: number }> {
    const res = await api.put('/printing/config', { pageUnitPrice });
    return res.data;
  },

  async getSectors(): Promise<string[]> {
    const res = await api.get('/printing/sectors');
    return res.data;
  },

  async getPrinters(referenceMonth?: string): Promise<PrinterItem[]> {
    const res = await api.get('/printing/printers', {
      params: referenceMonth ? { referenceMonth } : undefined,
    });
    return res.data;
  },

  async createPrinter(data: { name: string; serialNumber: string; sector: string }): Promise<PrinterItem> {
    const res = await api.post('/printing/printers', data);
    return res.data;
  },

  async updatePrinter(
    id: string,
    data: { name: string; serialNumber: string; sector: string; active?: boolean }
  ): Promise<PrinterItem> {
    const res = await api.put(`/printing/printers/${id}`, data);
    return res.data;
  },

  async togglePrinter(id: string): Promise<PrinterItem> {
    const res = await api.patch(`/printing/printers/${id}/toggle`);
    return res.data;
  },

  async deletePrinter(id: string): Promise<{ success: boolean }> {
    const res = await api.delete(`/printing/printers/${id}`);
    return res.data;
  },

  async getBatches(): Promise<PrintingMonthlyBatchSummary[]> {
    const res = await api.get('/printing/batches');
    return res.data;
  },

  async getMonthStatus(month: string): Promise<PrintingMonthStatus> {
    const res = await api.get(`/printing/batches/by-month/${encodeURIComponent(month)}`);
    return res.data;
  },

  async getBatchById(id: string): Promise<PrintingMonthlyBatchDetail> {
    const res = await api.get(`/printing/batches/${id}`);
    return res.data;
  },

  async createBatch(payload: {
    referenceMonth: string;
    notes?: string;
    entries: Array<
      | {
          type: 'CONSUMPTION';
          printerId: string;
          previousReading?: number;
          currentReading: number;
        }
      | {
          type: 'COMANDA';
          label: string;
          consumptionType: string;
          sector: string;
          amount: number;
        }
    >;
  }): Promise<PrintingMonthlyBatchDetail> {
    const res = await api.post('/printing/batches', payload);
    return res.data;
  },

  async deleteBatch(id: string): Promise<{ success: boolean }> {
    const res = await api.delete(`/printing/batches/${id}`);
    return res.data;
  },
};
