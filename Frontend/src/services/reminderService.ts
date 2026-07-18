import { api } from '../lib/api';
import { Reminder } from '../types';

export const reminderService = {
  getReminders: async (): Promise<Reminder[]> => {
    const { data } = await api.get('/reminders');
    return data;
  },

  createReminder: async (title: string, date: string): Promise<Reminder> => {
    const { data } = await api.post('/reminders', { title, date });
    return data;
  },

  deleteReminder: async (id: string): Promise<void> => {
    await api.delete(`/reminders/${id}`);
  }
};
