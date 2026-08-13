import { api } from '@/lib/api';

export interface SharedFile {
  id: string;
  name: string;
  originalName: string;
  fileUrl: string;
  fileSize: string;
  fileType: string;
  categoryId: string;
  category?: { id: string; name: string };
  description?: string | null;
  isFavorite: boolean;
  uploadedById: string;
  uploadedBy?: {
    id: string;
    name: string;
    role: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface FileCategory {
  id: string;
  name: string;
}

export interface FileFilterParams {
  search?: string;
  categoryId?: string;
  type?: string;
  favoriteOnly?: boolean;
}

export const fileService = {
  getFiles: async (params?: FileFilterParams): Promise<SharedFile[]> => {
    const response = await api.get('/files', { params });
    return response.data;
  },

  getCategories: async (): Promise<FileCategory[]> => {
    const response = await api.get('/files/categories');
    return response.data;
  },

  createFile: async (formData: FormData): Promise<SharedFile> => {
    const response = await api.post('/files', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  updateFile: async (id: string, data: { name?: string; category?: string; description?: string }): Promise<SharedFile> => {
    const response = await api.put(`/files/${id}`, data);
    return response.data;
  },

  toggleFavorite: async (id: string): Promise<SharedFile> => {
    const response = await api.patch(`/files/${id}/favorite`);
    return response.data;
  },

  deleteFile: async (id: string): Promise<void> => {
    await api.delete(`/files/${id}`);
  }
};
