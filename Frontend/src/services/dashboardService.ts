import { api } from '../lib/api';

export interface DashboardStats {
  tasksCount: number;
  remindersCount: number;
  articlesCount: number;
  inventoryCount: number;
  contractsCount?: number;
}

export const DashboardService = {
  getStats: async (): Promise<DashboardStats> => {
    const response = await api.get('/dashboard/stats');
    return response.data;
  }
};
