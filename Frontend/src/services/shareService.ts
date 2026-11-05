import { api } from '@/lib/api';

export interface ShareItemInput {
  id: string;
  type: 'TOOL' | 'FILE';
}

export interface FileKiwiShareResult {
  success: boolean;
  webfolderUrl: string;
  webfolderId: string;
  retentionHours: number;
  fileCount: number;
  totalSize: number;
  status?: 'uploading' | 'completed' | 'error';
  progress?: number;
}

export interface FileKiwiProgressResult {
  status: 'uploading' | 'completed' | 'error';
  progress: number;
  uploadedChunks: number;
  totalChunks: number;
  error?: string;
}

export const shareService = {
  async shareViaFileKiwi(items: ShareItemInput[], title?: string): Promise<FileKiwiShareResult> {
    const res = await api.post('/share/filekiwi', { items, title });
    return res.data;
  },

  async getUploadProgress(webfolderId: string): Promise<FileKiwiProgressResult> {
    const res = await api.get(`/share/filekiwi/${encodeURIComponent(webfolderId)}/progress`);
    return res.data;
  },
};
