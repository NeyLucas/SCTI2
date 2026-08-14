import { Request, Response } from 'express';
import { prisma } from '../server';
import bcrypt from 'bcrypt';
import { invalidateRbacCache, checkPermission } from '../middlewares/rbacMiddleware';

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

export const getPublicSettings = async (req: Request, res: Response) => {
  try {
    const publicKeys = ['COMPANY_NAME', 'BRAND_LOGO', 'BRAND_FAVICON', 'MIN_PASSWORD_LENGTH', 'UPLOAD_LIMIT_MB'];
    const settings = await prisma.appSetting.findMany({ 
      where: { key: { in: publicKeys } } 
    });
    res.json(settings);
  } catch (error) {
    console.error('Error fetching public settings:', error);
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

    const decoded = (req as any).user;
    if (!decoded) return res.status(401).json({ error: 'Não autorizado.' });
    const userRole = decoded.role;

    // Check permissions dynamically based on keys being saved
    let needsIdentity = false;
    let needsPolicies = false;
    let needsInventory = false;
    let needsSettings = false;

    for (const s of settings) {
      if (['COMPANY_NAME', 'SUPPORT_EMAIL', 'SUPPORT_PHONE'].includes(s.key)) needsIdentity = true;
      if (['MIN_PASSWORD_LENGTH', 'DEFAULT_PASSWORD', 'UPLOAD_LIMIT_MB'].includes(s.key)) needsPolicies = true;
      if (['INVENTORY_CATEGORY_MOBILE', 'INVENTORY_CATEGORY_TABLET', 'INVENTORY_CATEGORY_COLLECTOR', 'INVENTORY_CATEGORY_NOTEBOOK'].includes(s.key)) needsInventory = true;
      if (s.key === 'RBAC_MATRIX') needsSettings = true;
    }

    if (needsIdentity && !(await checkPermission(userRole, 'settings_identity', 'edit'))) {
      return res.status(403).json({ error: 'Acesso negado. Privilégios insuficientes para editar Identidade.' });
    }
    if (needsPolicies && !(await checkPermission(userRole, 'settings_policies', 'edit'))) {
      return res.status(403).json({ error: 'Acesso negado. Privilégios insuficientes para editar Políticas.' });
    }
    if (needsInventory && !(await checkPermission(userRole, 'inventory_integration', 'edit'))) {
      return res.status(403).json({ error: 'Acesso negado. Privilégios insuficientes para editar Integração de Inventário.' });
    }
    if (needsSettings && !(await checkPermission(userRole, 'settings', 'edit'))) {
      return res.status(403).json({ error: 'Acesso negado. Privilégios insuficientes para editar Controle de Acessos.' });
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

    const decoded = (req as any).user;
    if (!decoded) return res.status(401).json({ error: 'Não autorizado.' });
    const userRole = decoded.role;

    if (['BRAND_LOGO', 'BRAND_FAVICON'].includes(key)) {
      if (!(await checkPermission(userRole, 'settings_identity', 'edit'))) {
        return res.status(403).json({ error: 'Acesso negado. Privilégios insuficientes para editar Identidade.' });
      }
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
    if (!decoded) return res.status(401).json({ error: 'Não autorizado.' });
    const userRole = decoded.role;

    if (!(await checkPermission(userRole, 'settings_diagnostic', 'view'))) {
      return res.status(403).json({ error: 'Acesso negado. Privilégios insuficientes.' });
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
