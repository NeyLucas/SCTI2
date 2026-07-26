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
  };
}

export const messageService = {
  getMessages: async (otherUserId: string): Promise<Message[]> => {
    const response = await api.get(`/messages?userId=${otherUserId}`);
    return response.data;
  },

  sendMessage: async (receiverId: string, content: string): Promise<Message> => {
    const response = await api.post('/messages', { receiverId, content });
    return response.data;
  },

  pinMessage: async (id: string): Promise<Message> => {
    const response = await api.patch(`/messages/${id}/pin`);
    return response.data;
  }
};
