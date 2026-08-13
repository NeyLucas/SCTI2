import { Request, Response } from 'express';
import { prisma } from '../server';
import bcrypt from 'bcrypt';
import { invalidateRbacCache } from '../middlewares/rbacMiddleware';

// Lista configurações pelo array de chaves
export const getSettings = async (req: Request, res: Response) => {
  try {
    const { keys } = req.query; // ex: ?keys=KEY1,KEY2
    
    let where = {};
    if (keys && typeof keys === 'string') {
      const keysArray = keys.split(',').map(k => k.trim());
      where = { key: { in: keysArray } };
    }

    const settings = await prisma.appSetting.findMany({ where });
    res.json(settings);
  } catch (error) {
    console.error('Error fetching settings:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Salva/Atualiza múltiplas configurações de uma vez
export const saveSettings = async (req: Request, res: Response) => {
  try {
    const { settings } = req.body; // [{ key: 'X', value: 'Y' }, ...]
    
    if (!Array.isArray(settings)) {
      return res.status(400).json({ error: 'Expected an array of settings' });
    }

    // Faz um upsert para cada configuração
    const upserts = settings.map(s => 
      prisma.appSetting.upsert({
        where: { key: s.key },
        update: { value: s.value },
        create: { key: s.key, value: s.value }
      })
    );

    await prisma.$transaction(upserts);

    if (settings.some(s => s.key === 'RBAC_MATRIX')) {
      invalidateRbacCache();
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Error saving settings:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const uploadBrandImage = async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Nenhum arquivo enviado' });
    }

    const { key } = req.body;
    if (!key) {
      return res.status(400).json({ error: 'Chave não informada (ex: BRAND_LOGO)' });
    }

    const fileUrl = `/uploads/brand/${req.file.filename}`;

    await prisma.appSetting.upsert({
      where: { key: String(key) },
      update: { value: fileUrl },
      create: { key: String(key), value: fileUrl }
    });

    res.json({ success: true, url: fileUrl });
  } catch (error) {
    console.error('Error uploading brand image:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getDiagnostics = async (req: Request, res: Response) => {
  try {
    const decoded = (req as any).user;
    if (!decoded || !decoded.userId) {
      return res.status(401).json({ error: 'Não autorizado.' });
    }

    const dbUser = await prisma.user.findUnique({ where: { id: decoded.userId } });

    if (!dbUser || !dbUser.isAdmin) {
      return res.status(403).json({ error: 'Acesso negado. Apenas Administradores Globais.' });
    }

    const totalUsers = await prisma.user.count();
    const activeUsers = await prisma.user.count({ where: { status: 'ACTIVE' } });
    const totalFiles = await prisma.sharedFile.count();
    
    // Podemos tentar pegar o tamanho da pasta /uploads
    const fs = require('fs');
    const path = require('path');
    const uploadDir = path.join(__dirname, '../../uploads');
    
    let totalUploadSize = 0;
    
    try {
      const getDirSize = (dirPath: string) => {
        let size = 0;
        if (fs.existsSync(dirPath)) {
          const files = fs.readdirSync(dirPath);
          for (let i = 0; i < files.length; i++) {
            const filePath = path.join(dirPath, files[i]);
            const stats = fs.statSync(filePath);
            if (stats.isDirectory()) {
              size += getDirSize(filePath);
            } else {
              size += stats.size;
            }
          }
        }
        return size;
      };
      totalUploadSize = getDirSize(uploadDir);
    } catch (e) {
      console.log('Erro ao calcular tamanho da pasta:', e);
    }

    res.json({
      database: 'PostgreSQL (Prisma)',
      totalUsers,
      activeUsers,
      totalFiles,
      uploadSizeMb: (totalUploadSize / (1024 * 1024)).toFixed(2)
    });
  } catch (error) {
    console.error('Error getting diagnostics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
