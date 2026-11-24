import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../lib/jwt';
import { getProfilesMap, getUserAuthState } from './rbacMiddleware';

export interface AuthRequest extends Request {
  user?: {
    userId: string;
    role: string;
    profileId: string | null;
    departmentId: string | null;
    isSystemAdmin: boolean;
    isAdmin: boolean;
    permissions: Record<string, string[]>;
  };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Não autorizado. Token não providenciado.' });
    return;
  }

  const token = authHeader.split(' ')[1];
  const decoded = verifyToken(token);

  if (!decoded) {
    res.status(401).json({ error: 'Não autorizado. Token inválido ou expirado.' });
    return;
  }

  try {
    const userState = await getUserAuthState(decoded.userId);
    if (!userState) {
      res.status(401).json({ error: 'Não autorizado. Usuário não encontrado.' });
      return;
    }

    if (userState.status === 'INACTIVE') {
      res.status(403).json({ error: 'Conta inativa. Contate o administrador.' });
      return;
    }

    const profilesMap = await getProfilesMap();
    const profile =
      (userState.profileId && profilesMap.byId[userState.profileId]) ||
      profilesMap.byLegacyRole[userState.role] ||
      null;

    const isSystemAdmin = Boolean(profile?.isSystemAdmin);

    req.user = {
      userId: userState.id,
      role: userState.role,
      profileId: userState.profileId ?? profile?.id ?? null,
      departmentId: userState.departmentId,
      isSystemAdmin,
      isAdmin: isSystemAdmin,
      permissions: profile?.permissions || {},
    };

    next();
  } catch (error) {
    console.error('Erro no requireAuth:', error);
    res.status(500).json({ error: 'Erro interno na verificação de autenticação.' });
  }
};

export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void => {
  if (!req.user) {
    res.status(401).json({ error: 'Não autorizado.' });
    return;
  }

  if (req.user.isSystemAdmin !== true) {
    res.status(403).json({ error: 'Acesso negado. Privilégios insuficientes.' });
    return;
  }

  next();
};
