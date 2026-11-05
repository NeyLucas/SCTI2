import { api } from '@/lib/api';

export type BillingCycle = 'MONTHLY' | 'YEARLY';
export type ContractStatus = 'ACTIVE' | 'EXPIRING' | 'EXPIRED' | 'CANCELLED';

export interface AuditLog {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  details: string | null;
  contractId: string | null;
  userId: string | null;
  ipAddress: string | null;
  createdAt: string;
  user?: {
    id: string;
    name: string;
    email: string;
    avatar: string | null;
  } | null;
  contract?: {
    id: string;
    title: string;
    provider: string;
    contractNumber: string | null;
  } | null;
}

export interface Contract {
  id: string;
  title: string;
  provider: string;
  contractNumber: string | null;
  category: string | null;
  billingCycle: BillingCycle;
  amount: number;
  monthlyAmount: number;
  yearlyAmount: number;
  startDate: string;
  endDate: string | null;
  status: ContractStatus;
  effectiveStatus?: ContractStatus;
  notes: string | null;
  fileUrl: string | null;
  fileName: string | null;
  fileSize: number | null;
  fileType: string | null;
  createdById: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy?: {
    id: string;
    name: string;
    email: string;
    avatar: string | null;
  } | null;
  logs?: AuditLog[];
  _count?: {
    logs: number;
  };
}

export interface ContractStats {
  totalContracts: number;
  activeCount: number;
  expiringCount: number;
  expiredCount: number;
  totalMonthlyAmount: number;
  totalYearlyAmount: number;
}

export interface GetContractsParams {
  search?: string;
  status?: string;
  billingCycle?: string;
  category?: string;
}

export interface ContractCategory {
  id: string;
  name: string;
  createdAt: string;
}

export const contractService = {
  getCategories: async (): Promise<ContractCategory[]> => {
    const response = await api.get('/contract-categories');
    return response.data;
  },

  createCategory: async (name: string): Promise<ContractCategory> => {
    const response = await api.post('/contract-categories', { name });
    return response.data;
  },

  getContracts: async (params?: GetContractsParams): Promise<Contract[]> => {
    const response = await api.get('/contracts', { params });
    return response.data;
  },

  getStats: async (): Promise<ContractStats> => {
    const response = await api.get('/contracts/stats');
    return response.data;
  },

  getContractById: async (id: string): Promise<Contract> => {
    const response = await api.get(`/contracts/${id}`);
    return response.data;
  },

  getLogs: async (): Promise<AuditLog[]> => {
    const response = await api.get('/contracts/logs');
    return response.data;
  },

  createContract: async (formData: FormData): Promise<Contract> => {
    const response = await api.post('/contracts', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  updateContract: async (id: string, formData: FormData): Promise<Contract> => {
    const response = await api.put(`/contracts/${id}`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  deleteContract: async (id: string): Promise<void> => {
    await api.delete(`/contracts/${id}`);
  },

  logDownload: async (id: string): Promise<void> => {
    try {
      await api.post(`/contracts/${id}/log-download`);
    } catch (e) {
      // Silencioso para não bloquear a experiência do usuário
      console.error('Erro ao registrar log de download de contrato:', e);
    }
  },
};
