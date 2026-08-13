import { api } from '@/lib/api';

export interface QuickLink {
  id: string;
  title: string;
  url: string;
  categoryId: string;
  category?: { id: string; name: string };
  description?: string | null;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LinkCategory {
  id: string;
  name: string;
}

export interface LinkFilterParams {
  search?: string;
  categoryId?: string;
  favoriteOnly?: boolean;
}

export const quickLinkService = {
  getLinks: async (params?: LinkFilterParams): Promise<QuickLink[]> => {
    const response = await api.get('/links', { params });
    return response.data;
  },

  getCategories: async (): Promise<LinkCategory[]> => {
    const response = await api.get('/links/categories');
    return response.data;
  },

  createLink: async (data: Partial<QuickLink>): Promise<QuickLink> => {
    const response = await api.post('/links', data);
    return response.data;
  },

  updateLink: async (id: string, data: Partial<QuickLink>): Promise<QuickLink> => {
    const response = await api.put(`/links/${id}`, data);
    return response.data;
  },

  toggleFavorite: async (id: string): Promise<QuickLink> => {
    const response = await api.patch(`/links/${id}/favorite`);
    return response.data;
  },

  deleteLink: async (id: string): Promise<void> => {
    await api.delete(`/links/${id}`);
  }
};
