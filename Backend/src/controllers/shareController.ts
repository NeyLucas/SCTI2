import { Response } from 'express';
import path from 'path';
import fs from 'fs';
import { prisma } from '../server';
import { AuthRequest } from '../middlewares/authMiddleware';
import { hasUserPermission } from '../middlewares/rbacMiddleware';

const MAX_SHARE_ITEMS = 50;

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
  ownerUserId?: string;
}

const activeUploads = new Map<string, UploadProgressState>();

function classifyFileKiwiError(error: any): { status: number; message: string } {
  const raw = String(error?.message || '').trim();
  const lower = raw.toLowerCase();

  if (
    lower.includes('oauth') ||
    lower.includes('authentication failed') ||
    lower.includes('authentication is required') ||
    lower.includes('token expired') ||
    lower.includes('refresh token') ||
    lower.includes('filekiwi login') ||
    lower.includes('api returned 401') ||
    lower.includes('401')
  ) {
    return {
      status: 503,
      message:
        "Serviço FileKiwi não autenticado no servidor. Execute 'npx --prefix Backend filekiwi login' no servidor para conectar sua conta FileKiwi (API v3).",
    };
  }

  if (
    lower.includes('429') ||
    lower.includes('rate limit') ||
    lower.includes('daily limit') ||
    lower.includes('quota')
  ) {
    return {
      status: 429,
      message: 'Limite diário de envios da conta FileKiwi atingido. Tente novamente mais tarde.',
    };
  }

  if (lower.includes('410') || lower.includes('deprecated')) {
    return {
      status: 502,
      message: 'Endpoint do serviço FileKiwi indisponível ou atualizado. Verifique a versão de @file-kiwi/node no servidor.',
    };
  }

  return {
    status: 502,
    message: 'Falha ao conectar com o serviço FileKiwi: ' + (raw || 'Erro interno'),
  };
}

export class ShareController {
  static async getUploadProgress(req: AuthRequest, res: Response) {
    if (
      !hasUserPermission(req.user, 'tools', 'view') &&
      !hasUserPermission(req.user, 'files', 'view')
    ) {
      return res.status(403).json({ error: 'Acesso negado. Privilégios insuficientes.' });
    }

    const webfolderId = Array.isArray(req.params.webfolderId)
      ? req.params.webfolderId[0]
      : req.params.webfolderId;
    const state = webfolderId ? activeUploads.get(webfolderId) : undefined;

    if (!state) {
      return res.json({
        status: 'completed',
        progress: 100,
        uploadedChunks: 1,
        totalChunks: 1,
      });
    }

    if (
      state.ownerUserId &&
      state.ownerUserId !== req.user?.userId &&
      !req.user?.isSystemAdmin
    ) {
      return res.status(403).json({ error: 'Acesso negado ao progresso deste compartilhamento.' });
    }

    return res.json({
      status: state.status,
      progress: state.progress,
      uploadedChunks: state.uploadedChunks,
      totalChunks: state.totalChunks,
      ...(state.error ? { error: state.error } : {}),
    });
  }

  static async shareViaFileKiwi(req: AuthRequest, res: Response) {
    const { items, title } = req.body as { items: ShareItemInput[]; title?: string };

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Nenhum item selecionado para compartilhamento.' });
    }

    const hasInvalidItem = items.some(
      (i) => !i || typeof i.id !== 'string' || !i.id.trim() || (i.type !== 'TOOL' && i.type !== 'FILE')
    );
    if (hasInvalidItem) {
      return res.status(400).json({ error: 'Tipo ou identificador de item inválido para compartilhamento.' });
    }

    // Deduplicação e limite máximo de itens por lote
    const uniqueItems: ShareItemInput[] = [];
    const seenKeys = new Set<string>();
    for (const item of items) {
      const normalizedId = item.id.trim();
      const key = `${item.type}:${normalizedId}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        uniqueItems.push({ id: normalizedId, type: item.type });
      }
    }

    if (uniqueItems.length > MAX_SHARE_ITEMS) {
      return res.status(400).json({
        error: `Limite excedido: máximo de ${MAX_SHARE_ITEMS} itens por compartilhamento.`,
      });
    }

    const needsToolPerm = uniqueItems.some((i) => i.type === 'TOOL');
    const needsFilePerm = uniqueItems.some((i) => i.type === 'FILE');

    if (needsToolPerm && !hasUserPermission(req.user, 'tools', 'view')) {
      return res.status(403).json({ error: 'Acesso negado. Sem permissão para compartilhar ferramentas.' });
    }
    if (needsFilePerm && !hasUserPermission(req.user, 'files', 'view')) {
      return res.status(403).json({ error: 'Acesso negado. Sem permissão para compartilhar arquivos.' });
    }

    const uploadsDir = path.resolve(__dirname, '../../uploads');
    const uploadsPrefix = uploadsDir.endsWith(path.sep) ? uploadsDir : uploadsDir + path.sep;
    const batchId = 'share-' + Date.now() + '-' + Math.round(Math.random() * 1e6);
    // Staging fora de /uploads para evitar exposição pública mesmo durante o upload
    const tempBatchDir = path.resolve(__dirname, '../../tmp-share', batchId);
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

      for (const item of uniqueItems) {
        if (item.type === 'TOOL') {
          const tool = await prisma.internalTool.findUnique({ where: { id: item.id } });
          if (tool && tool.fileUrl) {
            const relPath = tool.fileUrl.replace(/^\/?uploads\//, '');
            const fullPath = path.resolve(uploadsDir, relPath);

            // Defesa estrita contra path traversal
            if (fullPath.startsWith(uploadsPrefix) && fs.existsSync(fullPath)) {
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

            // Defesa estrita contra path traversal
            if (fullPath.startsWith(uploadsPrefix) && fs.existsSync(fullPath)) {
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
          error:
            'Nenhum arquivo físico válido encontrado para os itens selecionados (pode ser link externo ou arquivo ausente).',
        });
      }

      // 2. Criar diretório temporário privado de staging para nomear os arquivos adequadamente
      fs.mkdirSync(tempBatchDir, { recursive: true });

      const stagedPaths: string[] = [];
      const usedNames = new Set<string>();

      for (const item of validFiles) {
        let safeName = item.displayName.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').trim();
        if (!safeName) safeName = 'arquivo' + path.extname(item.diskPath);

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

        // Link rígido no mesmo volume (zero cópia de disco); fallback para cópia rápida
        try {
          fs.linkSync(item.diskPath, targetStagedPath);
        } catch {
          fs.copyFileSync(item.diskPath, targetStagedPath);
        }

        stagedPaths.push(targetStagedPath);
      }

      // 3. Criar pasta na API v3 do FileKiwi (retorna link e folderId instantaneamente)
      const { createWebFolder, startUpload } = await import('@file-kiwi/node');
      const folderTitle = title?.trim() || 'SCTI - Arquivos Compartilhados';
      const webfolder = await createWebFolder({
        title: folderTitle,
        files: stagedPaths.map((p) => ({ filepath: p })),
      });

      const folderId = webfolder.folderId ?? webfolder.webfolderId;
      const folderUrl = webfolder.folderUrl ?? webfolder.webfolderUrl;
      const ownerUserId = req.user?.userId;

      const totalChunks = Math.max(
        1,
        (webfolder.files || []).reduce((acc, f) => acc + (Number(f.chunks) || 1), 0)
      );
      const fileChunksMap = new Map<string, number>();
      let hasUploadError = false;

      activeUploads.set(folderId, {
        status: 'uploading',
        progress: 0,
        uploadedChunks: 0,
        totalChunks,
        ownerUserId,
      });

      backgroundUploadStarted = true;

      // 4. Iniciar o upload criptografado ponta-a-ponta em background com rastreamento de progresso real
      startUpload(webfolder, {
        onProgress: (meta, uploadedForFile) => {
          const fileKey = meta.fileId ?? meta.fid ?? meta.filepath;
          fileChunksMap.set(fileKey, uploadedForFile);
          const totalUploaded = Array.from(fileChunksMap.values()).reduce((a, b) => a + b, 0);
          const pct = Math.min(99, Math.round((totalUploaded / totalChunks) * 100));
          activeUploads.set(folderId, {
            status: 'uploading',
            progress: pct,
            uploadedChunks: totalUploaded,
            totalChunks,
            ownerUserId,
          });
        },
        onError: (_meta, err: Error) => {
          hasUploadError = true;
          const current = activeUploads.get(folderId);
          activeUploads.set(folderId, {
            status: 'error',
            progress: current?.progress || 0,
            uploadedChunks: current?.uploadedChunks || 0,
            totalChunks,
            error: err?.message || 'Falha durante o envio dos pacotes.',
            ownerUserId,
          });
        },
      })
        .then(() => {
          if (!hasUploadError) {
            activeUploads.set(folderId, {
              status: 'completed',
              progress: 100,
              uploadedChunks: totalChunks,
              totalChunks,
              ownerUserId,
            });
          }
        })
        .catch((err: any) => {
          console.error('Erro no upload em background do FileKiwi:', err);
          const current = activeUploads.get(folderId);
          activeUploads.set(folderId, {
            status: 'error',
            progress: current?.progress || 0,
            uploadedChunks: current?.uploadedChunks || 0,
            totalChunks,
            error: err?.message || 'Erro no envio de arquivos para o FileKiwi.',
            ownerUserId,
          });
        })
        .finally(() => {
          cleanupStaging();
          setTimeout(() => {
            activeUploads.delete(folderId);
          }, 15 * 60 * 1000);
        });

      return res.json({
        success: true,
        webfolderUrl: folderUrl,
        webfolderId: folderId,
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
      const mapped = classifyFileKiwiError(error);
      return res.status(mapped.status).json({ error: mapped.message });
    }
  }
}
