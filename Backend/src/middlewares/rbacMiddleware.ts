import { Response, NextFunction } from 'express';
import type { AuthRequest } from './authMiddleware';
import { prisma } from '../server';
import { globalCache } from '../lib/cache';

export interface CachedAccessProfile {
  id: string;
  name: string;
  description: string | null;
  legacyRole: string | null;
  isSystemAdmin: boolean;
  isSystemDefault: boolean;
  permissions: Record<string, string[]>;
}

export interface ProfilesCacheMap {
  byId: Record<string, CachedAccessProfile>;
  byLegacyRole: Record<string, CachedAccessProfile>;
}

export interface CachedUserAuthState {
  id: string;
  status: 'ACTIVE' | 'INACTIVE';
  role: string;
  profileId: string | null;
  departmentId: string | null;
}

const PROFILES_MAP_KEY = 'ACCESS_PROFILES_MAP';
const USER_AUTH_PREFIX = 'user_auth_';
const USER_AUTH_TTL_SECONDS = 60;

export const invalidateRbacCache = () => {
  globalCache.del(PROFILES_MAP_KEY);
  globalCache.del('RBAC_MATRIX');
};

export const invalidateUserAuthCache = (userId: string) => {
  if (userId) {
    globalCache.del(`${USER_AUTH_PREFIX}${userId}`);
  }
};

export const getProfilesMap = async (): Promise<ProfilesCacheMap> => {
  const cached = globalCache.get<ProfilesCacheMap>(PROFILES_MAP_KEY);
  if (cached) {
    return cached;
  }

  const profiles = await prisma.accessProfile.findMany();
  const byId: Record<string, CachedAccessProfile> = {};
  const byLegacyRole: Record<string, CachedAccessProfile> = {};

  for (const p of profiles) {
    const rawPerms =
      p.permissions && typeof p.permissions === 'object' && !Array.isArray(p.permissions)
        ? (p.permissions as Record<string, string[]>)
        : {};

    const entry: CachedAccessProfile = {
      id: p.id,
      name: p.name,
      description: p.description,
      legacyRole: p.legacyRole,
      isSystemAdmin: p.isSystemAdmin,
      isSystemDefault: p.isSystemDefault,
      permissions: rawPerms,
    };

    byId[p.id] = entry;
    if (p.legacyRole) {
      byLegacyRole[p.legacyRole] = entry;
    }
  }

  const map: ProfilesCacheMap = { byId, byLegacyRole };
  globalCache.set(PROFILES_MAP_KEY, map);
  return map;
};

export const getUserAuthState = async (userId: string): Promise<CachedUserAuthState | null> => {
  const cacheKey = `${USER_AUTH_PREFIX}${userId}`;
  const cached = globalCache.get<CachedUserAuthState>(cacheKey);
  if (cached) {
    return cached;
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      status: true,
      role: true,
      profileId: true,
      departmentId: true,
    },
  });

  if (!user) {
    return null;
  }

  const state: CachedUserAuthState = {
    id: user.id,
    status: user.status,
    role: user.role,
    profileId: user.profileId,
    departmentId: user.departmentId,
  };

  globalCache.set(cacheKey, state, USER_AUTH_TTL_SECONDS);
  return state;
};

export const hasUserPermission = (
  user: AuthRequest['user'],
  resource: string,
  action: string
): boolean => {
  if (!user) return false;
  if (user.isSystemAdmin === true) return true;
  return Boolean(user.permissions?.[resource]?.includes(action));
};

export const requirePermission = (resource: string, action: string) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Não autorizado.' });
      return;
    }

    if (!hasUserPermission(req.user, resource, action)) {
      res.status(403).json({ error: 'Acesso negado. Privilégios insuficientes para esta ação.' });
      return;
    }

    next();
  };
};
