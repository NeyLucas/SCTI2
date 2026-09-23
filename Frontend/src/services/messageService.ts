import { api } from '@/lib/api';

export interface Message {
  id: string;
  content: string;
  senderId: string;
  receiverId: string;
  read: boolean;
  pinnedBySender: boolean;
  pinnedByReceiver: boolean;
  createdAt: string;
  sender?: {
    id: string;
    name: string;
    avatar?: string | null;
  };
  attachments?: {
    id: string;
    fileUrl: string;
    fileName: string;
  }[];
}

export const messageService = {
  getMessages: async (otherUserId: string): Promise<Message[]> => {
    const response = await api.get(`/messages?userId=${otherUserId}`);
    return response.data;
  },

  sendMessage: async (receiverId: string, content: string, files?: File[]): Promise<Message> => {
    const formData = new FormData();
    formData.append('receiverId', receiverId);
    if (content) formData.append('content', content);
    
    if (files && files.length > 0) {
      files.forEach(f => formData.append('files', f));
    }

    const response = await api.post('/messages', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  pinMessage: async (id: string): Promise<Message> => {
    const response = await api.patch(`/messages/${id}/pin`);
    return response.data;
  },

  getUnreadCount: async (): Promise<{ total: number; bySender: Record<string, number> }> => {
    const response = await api.get('/messages/unread-count');
    return response.data;
  },

  markAsRead: async (senderId: string): Promise<{ success: boolean }> => {
    const response = await api.put(`/messages/read/${senderId}`);
    return response.data;
  }
};
