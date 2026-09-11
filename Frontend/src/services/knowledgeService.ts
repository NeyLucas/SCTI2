import { api } from '@/lib/api';

export interface KnowledgeCategory {
  id: string;
  name: string;
  createdAt: string;
  _count?: {
    articles: number;
  };
}

export interface KnowledgeAttachment {
  id: string;
  articleId: string;
  fileUrl: string;
  fileName: string;
  createdAt: string;
}

export interface KnowledgeArticle {
  id: string;
  title: string;
  content: string;
  tags: string[];
  views: number;
  categoryId: string;
  authorId: string;
  createdAt: string;
  updatedAt: string;
  category: KnowledgeCategory;
  author: {
    id: string;
    name: string;
    role: string;
    avatar?: string | null;
  };
  attachments?: KnowledgeAttachment[];
}

export interface KnowledgeFilterParams {
  search?: string;
  categoryId?: string;
  tag?: string;
}

export const knowledgeService = {
  getArticles: async (params?: KnowledgeFilterParams): Promise<KnowledgeArticle[]> => {
    const response = await api.get('/knowledge', { params });
    return response.data;
  },

  getArticle: async (id: string): Promise<KnowledgeArticle> => {
    const response = await api.get(`/knowledge/${id}`);
    return response.data;
  },

  getCategories: async (): Promise<KnowledgeCategory[]> => {
    const response = await api.get('/knowledge/categories');
    return response.data;
  },

  createCategory: async (name: string): Promise<KnowledgeCategory> => {
    const response = await api.post('/knowledge/categories', { name });
    return response.data;
  },

  createArticle: async (data: FormData): Promise<KnowledgeArticle> => {
    const response = await api.post('/knowledge', data, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  updateArticle: async (id: string, data: FormData): Promise<KnowledgeArticle> => {
    const response = await api.put(`/knowledge/${id}`, data, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  deleteArticle: async (id: string): Promise<void> => {
    await api.delete(`/knowledge/${id}`);
  },

  uploadInlineImage: async (file: File): Promise<{ url: string; filename: string }> => {
    const formData = new FormData();
    formData.append('image', file);
    const response = await api.post('/knowledge/upload-image', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  }
};
