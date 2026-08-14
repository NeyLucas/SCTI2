import { Response, NextFunction } from 'express';
import { AuthRequest } from './authMiddleware';
import { prisma } from '../server';

// Cache in-memory simple para evitar bater no banco a cada request
let rbacCache: { matrix: any, timestamp: number } | null = null;
const CACHE_TTL = 60 * 1000; // 1 minuto

export const invalidateRbacCache = () => {
  rbacCache = null;
};

export const checkPermission = async (role: string, resource: string, action: string): Promise<boolean> => {
  if (role === 'ADMIN') return true;

  try {
    let matrix: any = {};
    const now = Date.now();

    if (rbacCache && (now - rbacCache.timestamp < CACHE_TTL)) {
      matrix = rbacCache.matrix;
    } else {
      const setting = await prisma.appSetting.findUnique({
        where: { key: 'RBAC_MATRIX' }
      });

      if (setting && setting.value) {
         matrix = JSON.parse(setting.value);
         rbacCache = { matrix, timestamp: now };
      }
    }

    const rolePermissions = matrix[role] || {};
    const resourcePermissions = rolePermissions[resource] || [];

    return resourcePermissions.includes(action);
  } catch (error) {
    console.error('Error in checkPermission:', error);
    return false;
  }
};

export const requirePermission = (resource: string, action: string) => {
  return async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) {
       res.status(401).json({ error: 'Não autorizado.' });
       return;
    }

    const hasPermission = await checkPermission(req.user.role, resource, action);
    
    if (!hasPermission) {
       res.status(403).json({ error: 'Acesso negado. Privilégios insuficientes para esta ação.' });
       return;
    }

    next();

  };
};
