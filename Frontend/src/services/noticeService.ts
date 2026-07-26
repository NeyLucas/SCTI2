import { api } from '@/lib/api';

export interface Notice {
  id: string;
  title: string;
  content: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  active: boolean;
  authorId: string;
  createdAt: string;
  updatedAt: string;
  author: {
    id: string;
    name: string;
    role: string;
  };
}

export const noticeService = {
  getNotices: async (activeOnly: boolean = false): Promise<Notice[]> => {
    const response = await api.get(`/notices${activeOnly ? '?active=true' : ''}`);
    return response.data;
  },

  createNotice: async (data: Partial<Notice>): Promise<Notice> => {
    const response = await api.post('/notices', data);
    return response.data;
  },

  updateNotice: async (id: string, data: Partial<Notice>): Promise<Notice> => {
    const response = await api.put(`/notices/${id}`, data);
    return response.data;
  }
};
