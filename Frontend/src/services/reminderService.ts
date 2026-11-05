import { api } from '../lib/api';

export interface Reminder {
  id: string;
  title: string;
  date: string;
  done: boolean;
  userId: string;
  createdAt: string;
}

export const ReminderService = {
  getReminders: async (): Promise<Reminder[]> => {
    const response = await api.get('/reminders');
    return response.data;
  },
  
  createReminder: async (title: string): Promise<Reminder> => {
    const response = await api.post('/reminders', { title });
    return response.data;
  },

  updateReminder: async (id: string, data: { title?: string, done?: boolean }): Promise<Reminder> => {
    const response = await api.put(`/reminders/${id}`, data);
    return response.data;
  },

  deleteReminder: async (id: string): Promise<void> => {
    await api.delete(`/reminders/${id}`);
  }
};
