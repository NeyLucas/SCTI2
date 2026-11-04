import { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { prisma } from '../server';

interface ShareItemInput {
  id: string;
  type: 'TOOL' | 'FILE';
}

export class ShareController {
  static async shareViaFileKiwi(req: Request, res: Response) {
    const { items, title } = req.body as { items: ShareItemInput[]; title?: string };

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Nenhum item selecionado para compartilhamento.' });
    }

    const uploadsDir = path.resolve(__dirname, '../../uploads');
    const batchId = 'share-' + Date.now() + '-' + Math.round(Math.random() * 1e6);
    const tempBatchDir = path.join(uploadsDir, 'temp-filekiwi', batchId);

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

      // 3. Criar a WebFolder no FileKiwi (carregamento dinâmico para resiliência no boot)
      const { createWebFolder, startUpload } = await import('@file-kiwi/node');
      const folderTitle = title?.trim() || 'SCTI - Arquivos Compartilhados';
      const webfolder = await createWebFolder({
        title: folderTitle,
        files: stagedPaths.map(p => ({ filepath: p })),
      });

      // 4. Iniciar o upload criptografado ponta-a-ponta
      await startUpload(webfolder);

      return res.json({
        success: true,
        webfolderUrl: webfolder.webfolderUrl,
        webfolderId: webfolder.webfolderId,
        retentionHours: webfolder.retentionHours || 90,
        fileCount: stagedPaths.length,
        totalSize: validFiles.reduce((acc, f) => acc + f.size, 0),
      });
    } catch (error: any) {
      console.error('Erro ao gerar compartilhamento no FileKiwi:', error);
      return res.status(500).json({ 
        error: 'Falha ao conectar com o serviço FileKiwi: ' + (error?.message || 'Erro interno') 
      });
    } finally {
      // 5. Limpeza do diretório de staging (sempre executada)
      try {
        if (fs.existsSync(tempBatchDir)) {
          fs.rmSync(tempBatchDir, { recursive: true, force: true });
        }
      } catch (cleanErr) {
        console.error('Erro ao limpar staging do FileKiwi:', cleanErr);
      }
    }
  }
}
