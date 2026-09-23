import { api } from '../lib/api';
import { Task, TaskRequest, TaskStatus } from '../types';

export const taskService = {
  getBoardTasks: async (): Promise<Task[]> => {
    const { data } = await api.get('/tasks/board');
    return data;
  },

  getRequestedTasks: async (): Promise<TaskRequest[]> => {
    const { data } = await api.get('/tasks/requested');
    return data;
  },

  createTask: async (formData: FormData): Promise<TaskRequest> => {
    // Note: formData must contain title, description, priority, assigneeIds[] and files[]
    const { data } = await api.post('/tasks', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  updateTaskStatus: async (id: string, status: TaskStatus): Promise<Task> => {
    const { data } = await api.patch(`/tasks/${id}/status`, { status });
    return data;
  },

  confirmTask: async (id: string): Promise<Task> => {
    const { data } = await api.patch(`/tasks/${id}/confirm`);
    return data;
  },

  confirmRequestAll: async (id: string): Promise<void> => {
    await api.patch(`/tasks/request/${id}/confirm`);
  },

  getHistoryTasks: async (): Promise<Task[]> => {
    const { data } = await api.get('/tasks/history');
    return data;
  },

  editTask: async (id: string, formData: FormData): Promise<void> => {
    await api.put(`/tasks/${id}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  deleteTask: async (id: string): Promise<void> => {
    await api.delete(`/tasks/${id}`);
  },

  getMyTasksCount: async (): Promise<{ count: number; awaitingApprovalCount?: number }> => {
    const { data } = await api.get('/tasks/my-count');
    return data;
  }
};
