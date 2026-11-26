import { Response } from 'express';
import fs from 'fs';
import path from 'path';
import { AuthRequest } from '../middlewares/authMiddleware';

/**
 * Serve sensitive uploaded documents (signed terms and contracts)
 * strictly after authentication and RBAC verification.
 */
export const serveProtectedUpload = (folder: 'terms' | 'contracts') => {
  const baseDir = path.resolve(__dirname, '../../uploads', folder);

  return (req: AuthRequest, res: Response) => {
    const rawFilename = String(req.params.filename || '');

    if (
      !rawFilename ||
      rawFilename.startsWith('.') ||
      rawFilename.includes('/') ||
      rawFilename.includes('\\') ||
      rawFilename.includes('\0') ||
      path.basename(rawFilename) !== rawFilename
    ) {
      return res.status(400).json({ error: 'Nome de arquivo inválido.' });
    }

    const filePath = path.resolve(baseDir, rawFilename);
    if (!filePath.startsWith(baseDir + path.sep)) {
      return res.status(403).json({ error: 'Acesso negado.' });
    }

    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      return res.status(404).json({ error: 'Arquivo não encontrado.' });
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');

    if (req.query.download) {
      const originalName = req.query.filename
        ? String(req.query.filename)
        : rawFilename;
      const safeName = originalName.replace(/["\r\n\/\\]/g, '_');
      const encodedName = encodeURIComponent(originalName);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${safeName}"; filename*=UTF-8''${encodedName}`
      );
    }

    return res.sendFile(filePath);
  };
};
