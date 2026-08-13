import { api } from '@/lib/api';

export interface InternalTool {
  id: string;
  name: string;
  description?: string | null;
  categoryId: string;
  category?: { id: string; name: string };
  version?: string | null;
  fileUrl?: string | null;
  fileName?: string | null;
  externalUrl?: string | null;
  fileSize?: string | null;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ToolCategory {
  id: string;
  name: string;
}

export interface ToolFilterParams {
  search?: string;
  categoryId?: string;
  favoriteOnly?: boolean;
}

export const toolService = {
  getTools: async (params?: ToolFilterParams): Promise<InternalTool[]> => {
    const response = await api.get('/tools', { params });
    return response.data;
  },

  getCategories: async (): Promise<ToolCategory[]> => {
    const response = await api.get('/tools/categories');
    return response.data;
  },

  createTool: async (formData: FormData): Promise<InternalTool> => {
    const response = await api.post('/tools', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  updateTool: async (id: string, formData: FormData): Promise<InternalTool> => {
    const response = await api.put(`/tools/${id}`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  toggleFavorite: async (id: string): Promise<InternalTool> => {
    const response = await api.patch(`/tools/${id}/favorite`);
    return response.data;
  },

  deleteTool: async (id: string): Promise<void> => {
    await api.delete(`/tools/${id}`);
  }
};
