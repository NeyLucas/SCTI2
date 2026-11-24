import { Response } from 'express';
import path from 'path';
import fs from 'fs';
import { prisma } from '../server';
import { AuthRequest } from '../middlewares/authMiddleware';
import { hasUserPermission } from '../middlewares/rbacMiddleware';

interface ShareItemInput {
  id: string;
  type: 'TOOL' | 'FILE';
}

interface UploadProgressState {
  status: 'uploading' | 'completed' | 'error';
  progress: number;
  uploadedChunks: number;
  totalChunks: number;
  error?: string;
}

const activeUploads = new Map<string, UploadProgressState>();

export class ShareController {
  static async getUploadProgress(req: AuthRequest, res: Response) {
    if (
      !hasUserPermission(req.user, 'tools', 'view') &&
      !hasUserPermission(req.user, 'files', 'view')
    ) {
      return res.status(403).json({ error: 'Acesso negado. Privilégios insuficientes.' });
    }

    const webfolderId = Array.isArray(req.params.webfolderId) ? req.params.webfolderId[0] : req.params.webfolderId;
    const state = webfolderId ? activeUploads.get(webfolderId) : undefined;

    if (!state) {
      return res.json({
        status: 'completed',
        progress: 100,
        uploadedChunks: 1,
        totalChunks: 1,
      });
    }

    return res.json(state);
  }

  static async shareViaFileKiwi(req: AuthRequest, res: Response) {
    const { items, title } = req.body as { items: ShareItemInput[]; title?: string };

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Nenhum item selecionado para compartilhamento.' });
    }

    const hasInvalidType = items.some((i) => i?.type !== 'TOOL' && i?.type !== 'FILE');
    if (hasInvalidType) {
      return res.status(400).json({ error: 'Tipo de item inválido para compartilhamento.' });
    }

    const needsToolPerm = items.some((i) => i.type === 'TOOL');
    const needsFilePerm = items.some((i) => i.type === 'FILE');

    if (needsToolPerm && !hasUserPermission(req.user, 'tools', 'view')) {
      return res.status(403).json({ error: 'Acesso negado. Sem permissão para compartilhar ferramentas.' });
    }
    if (needsFilePerm && !hasUserPermission(req.user, 'files', 'view')) {
      return res.status(403).json({ error: 'Acesso negado. Sem permissão para compartilhar arquivos.' });
    }

    const uploadsDir = path.resolve(__dirname, '../../uploads');
    const batchId = 'share-' + Date.now() + '-' + Math.round(Math.random() * 1e6);
    const tempBatchDir = path.join(uploadsDir, 'temp-filekiwi', batchId);
    let backgroundUploadStarted = false;

    const cleanupStaging = () => {
      try {
        if (fs.existsSync(tempBatchDir)) {
          fs.rmSync(tempBatchDir, { recursive: true, force: true });
        }
      } catch (cleanErr) {
        console.error('Erro ao limpar staging do FileKiwi:', cleanErr);
      }
    };

    try {
      // 1. Localizar e validar cada arquivo no banco
      const validFiles: { diskPath: string; displayName: string; size: number }[] = [];

      for (const item of items) {
        if (item.type === 'TOOL') {
          const tool = await prisma.internalTool.findUnique({ where: { id: item.id } });
          if (tool && tool.fileUrl) {
            const relPath = tool.fileUrl.replace(/^\/?uploads\//, '');
            const fullPath = path.resolve(uploadsDir, relPath);

            // Defesa contra path traversal
            if (fullPath.startsWith(uploadsDir) && fs.existsSync(fullPath)) {
              const ext = path.extname(fullPath);
              const displayName = tool.fileName || (tool.name + ext);
              const stats = fs.statSync(fullPath);
              validFiles.push({ diskPath: fullPath, displayName, size: stats.size });
            }
          }
        } else if (item.type === 'FILE') {
          const file = await prisma.sharedFile.findUnique({ where: { id: item.id } });
          if (file && file.fileUrl) {
            const relPath = file.fileUrl.replace(/^\/?uploads\//, '');
            const fullPath = path.resolve(uploadsDir, relPath);

            // Defesa contra path traversal
            if (fullPath.startsWith(uploadsDir) && fs.existsSync(fullPath)) {
              const ext = path.extname(fullPath);
              const displayName = file.originalName || (file.name + ext);
              const stats = fs.statSync(fullPath);
              validFiles.push({ diskPath: fullPath, displayName, size: stats.size });
            }
          }
        }
      }

      if (validFiles.length === 0) {
        return res.status(400).json({ 
          error: 'Nenhum arquivo físico válido encontrado para os itens selecionados (pode ser link externo ou arquivo ausente).' 
        });
      }

      // 2. Criar diretório temporário de staging para nomear os arquivos adequadamente
      fs.mkdirSync(tempBatchDir, { recursive: true });

      const stagedPaths: string[] = [];
      const usedNames = new Set<string>();

      for (const item of validFiles) {
        // Higienizar nome do arquivo para SO
        let safeName = item.displayName.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').trim();
        if (!safeName) safeName = 'arquivo' + path.extname(item.diskPath);

        // Tratar duplicidade de nomes no mesmo lote
        let finalName = safeName;
        let counter = 1;
        const nameExt = path.extname(safeName);
        const nameBase = path.basename(safeName, nameExt);
        while (usedNames.has(finalName.toLowerCase())) {
          finalName = `${nameBase}_${counter}${nameExt}`;
          counter++;
        }
        usedNames.add(finalName.toLowerCase());

        const targetStagedPath = path.join(tempBatchDir, finalName);

        // Tentar link rígido (zero cópia de disco); fallback para cópia rápida
        try {
          fs.linkSync(item.diskPath, targetStagedPath);
        } catch {
          fs.copyFileSync(item.diskPath, targetStagedPath);
        }

        stagedPaths.push(targetStagedPath);
      }

      // 3. Criar a WebFolder no FileKiwi (retorna o link e webfolderId instantaneamente)
      const { createWebFolder, startUpload } = await import('@file-kiwi/node');
      const folderTitle = title?.trim() || 'SCTI - Arquivos Compartilhados';
      const webfolder = await createWebFolder({
        title: folderTitle,
        files: stagedPaths.map(p => ({ filepath: p })),
      });

      const totalChunks = Math.max(
        1,
        (webfolder.files || []).reduce((acc: number, f: any) => acc + (Number(f.chunks) || 1), 0)
      );
      const fileChunksMap = new Map<string, number>();
      let hasUploadError = false;

      activeUploads.set(webfolder.webfolderId, {
        status: 'uploading',
        progress: 0,
        uploadedChunks: 0,
        totalChunks,
      });

      backgroundUploadStarted = true;

      // 4. Iniciar o upload criptografado ponta-a-ponta em background com rastreamento de progresso real
      startUpload(webfolder, {
        onProgress: (meta: any, uploadedForFile: number) => {
          fileChunksMap.set(meta.id, uploadedForFile);
          const totalUploaded = Array.from(fileChunksMap.values()).reduce((a, b) => a + b, 0);
          const pct = Math.min(99, Math.round((totalUploaded / totalChunks) * 100));
          activeUploads.set(webfolder.webfolderId, {
            status: 'uploading',
            progress: pct,
            uploadedChunks: totalUploaded,
            totalChunks,
          });
        },
        onError: (_meta: any, err: Error) => {
          hasUploadError = true;
          const current = activeUploads.get(webfolder.webfolderId);
          activeUploads.set(webfolder.webfolderId, {
            status: 'error',
            progress: current?.progress || 0,
            uploadedChunks: current?.uploadedChunks || 0,
            totalChunks,
            error: err?.message || 'Falha durante o envio dos pacotes.',
          });
        },
      })
        .then(() => {
          if (!hasUploadError) {
            activeUploads.set(webfolder.webfolderId, {
              status: 'completed',
              progress: 100,
              uploadedChunks: totalChunks,
              totalChunks,
            });
          }
        })
        .catch((err: any) => {
          console.error('Erro no upload em background do FileKiwi:', err);
          const current = activeUploads.get(webfolder.webfolderId);
          activeUploads.set(webfolder.webfolderId, {
            status: 'error',
            progress: current?.progress || 0,
            uploadedChunks: current?.uploadedChunks || 0,
            totalChunks,
            error: err?.message || 'Erro no envio de arquivos para o FileKiwi.',
          });
        })
        .finally(() => {
          cleanupStaging();
          setTimeout(() => {
            activeUploads.delete(webfolder.webfolderId);
          }, 15 * 60 * 1000);
        });

      // Retornar imediatamente com o Link e QR Code prontos
      return res.json({
        success: true,
        webfolderUrl: webfolder.webfolderUrl,
        webfolderId: webfolder.webfolderId,
        retentionHours: webfolder.retentionHours || 90,
        fileCount: stagedPaths.length,
        totalSize: validFiles.reduce((acc, f) => acc + f.size, 0),
        status: 'uploading',
        progress: 0,
      });
    } catch (error: any) {
      if (!backgroundUploadStarted) {
        cleanupStaging();
      }
      console.error('Erro ao gerar compartilhamento no FileKiwi:', error);
      return res.status(500).json({ 
        error: 'Falha ao conectar com o serviço FileKiwi: ' + (error?.message || 'Erro interno') 
      });
    }
  }
}
