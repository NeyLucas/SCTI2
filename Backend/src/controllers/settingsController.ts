import { Request, Response } from 'express';
import fs from 'fs';
import { prisma } from '../server';
import { invalidateRbacCache, hasUserPermission } from '../middlewares/rbacMiddleware';
import { AuthRequest } from '../middlewares/authMiddleware';
import { globalCache } from '../lib/cache';
import { isValidEmail, isValidPhone, isValidInteger } from '../utils/validators';
import { getIO } from '../lib/socket';

const PUBLIC_SETTING_KEYS = [
  'COMPANY_NAME',
  'BRAND_LOGO',
  'BRAND_FAVICON',
  'MIN_PASSWORD_LENGTH',
  'UPLOAD_LIMIT_MB',
];

function canReadSettingKey(user: AuthRequest['user'], key: string): boolean {
  if (PUBLIC_SETTING_KEYS.includes(key)) {
    return true;
  }
  if (!user) {
    return false;
  }
  if (key === 'DEFAULT_PASSWORD') {
    return hasUserPermission(user, 'settings_policies', 'view');
  }
  if (key === 'SUPPORT_EMAIL' || key === 'SUPPORT_PHONE') {
    return hasUserPermission(user, 'settings_identity', 'view');
  }
  if (key === 'RBAC_MATRIX') {
    return hasUserPermission(user, 'settings', 'view');
  }
  return (
    hasUserPermission(user, 'settings_policies', 'view') ||
    hasUserPermission(user, 'settings_identity', 'view') ||
    hasUserPermission(user, 'settings', 'view')
  );
}

function clearSettingsCache() {
  const keys = globalCache.keys();
  keys.forEach((k) => {
    if (k.startsWith('settings_') || k === 'public_settings') {
      globalCache.del(k);
    }
  });
}

// Lista configurações pelo array de chaves com filtragem/autorização estrita
export const getSettings = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Não autorizado.' });
    }

    const { keys } = req.query; // ex: ?keys=KEY1,KEY2

    let allSettings = globalCache.get<any[]>('settings_all_raw');
    if (!allSettings) {
      allSettings = await prisma.appSetting.findMany();
      globalCache.set('settings_all_raw', allSettings);
    }

    if (keys && typeof keys === 'string') {
      const keysArray = keys
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean);

      for (const requestedKey of keysArray) {
        if (!canReadSettingKey(req.user, requestedKey)) {
          return res.status(403).json({
            error: 'Acesso negado. Privilégios insuficientes para consultar esta configuração.',
          });
        }
      }

      return res.json(allSettings.filter((s) => keysArray.includes(s.key)));
    }

    return res.json(allSettings.filter((s) => canReadSettingKey(req.user, s.key)));
  } catch (error) {
    console.error('Error fetching settings:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

export const getPublicSettings = async (req: Request, res: Response) => {
  try {
    const cacheKey = 'public_settings';
    const cached = globalCache.get(cacheKey);
    if (cached) {
      return res.json(cached);
    }

    const settings = await prisma.appSetting.findMany({
      where: { key: { in: PUBLIC_SETTING_KEYS } },
    });

    globalCache.set(cacheKey, settings);
    return res.json(settings);
  } catch (error) {
    console.error('Error fetching public settings:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// Salva/Atualiza múltiplas configurações de uma vez
export const saveSettings = async (req: AuthRequest, res: Response) => {
  try {
    const { settings } = req.body; // [{ key: 'X', value: 'Y' }, ...]

    if (!Array.isArray(settings)) {
      return res.status(400).json({ error: 'Expected an array of settings' });
    }

    if (!req.user) {
      return res.status(401).json({ error: 'Não autorizado.' });
    }

    let needsIdentity = false;
    let needsPolicies = false;
    let needsSettings = false;

    for (const s of settings) {
      if (['COMPANY_NAME', 'SUPPORT_EMAIL', 'SUPPORT_PHONE'].includes(s.key)) needsIdentity = true;
      if (['MIN_PASSWORD_LENGTH', 'DEFAULT_PASSWORD', 'UPLOAD_LIMIT_MB'].includes(s.key)) needsPolicies = true;
      if (s.key === 'RBAC_MATRIX') needsSettings = true;

      if (s.key === 'MIN_PASSWORD_LENGTH') {
        if (!isValidInteger(s.value, 4, 64)) {
          return res.status(400).json({ error: 'O tamanho mínimo de senha deve ser um número inteiro entre 4 e 64.' });
        }
      }
      if (s.key === 'UPLOAD_LIMIT_MB') {
        if (!isValidInteger(s.value, 1, 1024)) {
          return res.status(400).json({ error: 'O limite de upload deve ser um número inteiro entre 1 e 1024 MB.' });
        }
      }
      if (s.key === 'DEFAULT_PASSWORD') {
        if (typeof s.value !== 'string' || s.value.length < 4) {
          return res.status(400).json({ error: 'A senha padrão deve ter no mínimo 4 caracteres.' });
        }
      }
      if (s.key === 'SUPPORT_EMAIL') {
        if (!isValidEmail(s.value)) {
          return res.status(400).json({ error: 'O e-mail de suporte informado é inválido.' });
        }
      }
      if (s.key === 'SUPPORT_PHONE') {
        if (s.value && !isValidPhone(s.value)) {
          return res.status(400).json({ error: 'O telefone/ramal de suporte informado é inválido.' });
        }
      }
      if (s.key === 'COMPANY_NAME') {
        if (!s.value || typeof s.value !== 'string' || !s.value.trim()) {
          return res.status(400).json({ error: 'O nome do sistema/empresa não pode ser vazio.' });
        }
      }
    }

    if (needsIdentity && !hasUserPermission(req.user, 'settings_identity', 'edit')) {
      return res.status(403).json({ error: 'Acesso negado. Privilégios insuficientes para editar Identidade.' });
    }
    if (needsPolicies && !hasUserPermission(req.user, 'settings_policies', 'edit')) {
      return res.status(403).json({ error: 'Acesso negado. Privilégios insuficientes para editar Políticas.' });
    }
    if (needsSettings && !hasUserPermission(req.user, 'settings', 'edit')) {
      return res.status(403).json({ error: 'Acesso negado. Privilégios insuficientes para editar Controle de Acessos.' });
    }
    if (!needsIdentity && !needsPolicies && !needsSettings && !hasUserPermission(req.user, 'settings', 'edit')) {
      return res.status(403).json({ error: 'Acesso negado. Privilégios insuficientes para editar configurações.' });
    }

    const upserts = settings.map((s) =>
      prisma.appSetting.upsert({
        where: { key: s.key },
        update: { value: s.value },
        create: { key: s.key, value: s.value },
      })
    );

    await prisma.$transaction(upserts);

    if (settings.some((s) => s.key === 'RBAC_MATRIX')) {
      invalidateRbacCache();
    }

    clearSettingsCache();

    try {
      getIO().emit('settings:updated');
    } catch {
      // Ignora erro se socket não estiver conectado
    }

    return res.json({ success: true });
  } catch (error) {
    console.error('Error saving settings:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

const ALLOWED_BRAND_KEYS = ['BRAND_LOGO', 'BRAND_FAVICON'];

function removeUploadedFileSafely(filePath?: string) {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // Ignore cleanup errors
  }
}

export const uploadBrandImage = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Nenhum arquivo enviado' });
    }

    const { key } = req.body;
    if (!key) {
      removeUploadedFileSafely(req.file.path);
      return res.status(400).json({ error: 'Chave não informada (ex: BRAND_LOGO)' });
    }

    if (!req.user) {
      removeUploadedFileSafely(req.file.path);
      return res.status(401).json({ error: 'Não autorizado.' });
    }

    if (!hasUserPermission(req.user, 'settings_identity', 'edit')) {
      removeUploadedFileSafely(req.file.path);
      return res.status(403).json({ error: 'Acesso negado. Privilégios insuficientes para editar Identidade.' });
    }

    if (!ALLOWED_BRAND_KEYS.includes(String(key))) {
      removeUploadedFileSafely(req.file.path);
      return res.status(400).json({ error: 'Chave de imagem inválida.' });
    }

    const fileUrl = `/uploads/brand/${req.file.filename}`;

    await prisma.appSetting.upsert({
      where: { key: String(key) },
      update: { value: fileUrl },
      create: { key: String(key), value: fileUrl },
    });

    clearSettingsCache();

    try {
      getIO().emit('settings:updated');
    } catch {
      // Ignora erro se socket não estiver conectado
    }

    return res.json({ success: true, url: fileUrl });
  } catch (error) {
    console.error('Error uploading brand image:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

export const getDiagnostics = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Não autorizado.' });
    }

    if (!hasUserPermission(req.user, 'settings_diagnostic', 'view')) {
      return res.status(403).json({ error: 'Acesso negado. Privilégios insuficientes.' });
    }

    const totalUsers = await prisma.user.count();
    const activeUsers = await prisma.user.count({ where: { status: 'ACTIVE' } });
    const totalFiles = await prisma.sharedFile.count();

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

    return res.json({
      database: 'PostgreSQL (Prisma)',
      totalUsers,
      activeUsers,
      totalFiles,
      uploadSizeMb: (totalUploadSize / (1024 * 1024)).toFixed(2),
    });
  } catch (error) {
    console.error('Error getting diagnostics:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
