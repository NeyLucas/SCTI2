import { Response, NextFunction } from 'express';
import { AuthRequest } from './authMiddleware';
import { prisma } from '../server';

import { globalCache } from '../lib/cache';

export const invalidateRbacCache = () => {
  globalCache.del('RBAC_MATRIX');
};

export const checkPermission = async (role: string, isAdmin: boolean | undefined, resource: string, action: string): Promise<boolean> => {
  if (role === 'ADMIN' || isAdmin) return true;

  try {
    let matrix: any = globalCache.get('RBAC_MATRIX');

    if (!matrix) {
      const setting = await prisma.appSetting.findUnique({
        where: { key: 'RBAC_MATRIX' }
      });

      if (setting && setting.value) {
         matrix = JSON.parse(setting.value);
         globalCache.set('RBAC_MATRIX', matrix); // Caches for the default TTL (1h)
      } else {
         matrix = {};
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

    if (req.user.role === 'ADMIN' || req.user.isAdmin) {
       next();
       return;
    }

    const hasPermission = await checkPermission(req.user.role, req.user.isAdmin, resource, action);
    
    if (!hasPermission) {
       res.status(403).json({ error: 'Acesso negado. Privilégios insuficientes para esta ação.' });
       return;
    }

    next();

  };
};
