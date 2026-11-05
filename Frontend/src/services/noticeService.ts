import { api } from '@/lib/api';
import { NoticePriority } from '@/types';

export interface NoticeAttachment {
  id: string;
  noticeId: string;
  fileUrl: string;
  fileName: string;
  createdAt: string;
}

export interface Notice {
  id: string;
  title: string;
  content: string;
  priorityId: string;
  priority?: NoticePriority;
  pinned: boolean;
  authorId: string;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  historyExpiresAt: string;
  author: {
    id: string;
    name: string;
    role: string;
    avatar?: string | null;
  };
  attachments?: NoticeAttachment[];
}

export const noticeService = {
  getNotices: async (): Promise<Notice[]> => {
    const response = await api.get('/notices');
    return response.data;
  },

  getHistory: async (): Promise<Notice[]> => {
    const response = await api.get('/notices/history');
    return response.data;
  },

  createNotice: async (data: FormData): Promise<Notice> => {
    const response = await api.post('/notices', data, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  updateNotice: async (id: string, data: FormData): Promise<Notice> => {
    const response = await api.put(`/notices/${id}`, data, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  pinNotice: async (id: string, pinned: boolean): Promise<Notice> => {
    const response = await api.patch(`/notices/${id}/pin`, { pinned });
    return response.data;
  },

  deleteNotice: async (id: string): Promise<void> => {
    await api.delete(`/notices/${id}`);
  }
};
