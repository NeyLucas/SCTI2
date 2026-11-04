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
}

export const shareService = {
  async shareViaFileKiwi(items: ShareItemInput[], title?: string): Promise<FileKiwiShareResult> {
    const res = await api.post('/share/filekiwi', { items, title });
    return res.data;
  },
};
