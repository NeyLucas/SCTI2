import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../lib/jwt';
import { prisma } from '../server';

export interface AuthRequest extends Request {
  user?: {
    userId: string;
    role: string;
    isAdmin?: boolean;
  };
}

export const requireAuth = (req: AuthRequest, res: Response, next: NextFunction): void => {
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

  req.user = decoded;
  next();
};

export const requireAdmin = (req: AuthRequest, res: Response, next: NextFunction): void => {
  if (!req.user) {
    res.status(401).json({ error: 'Não autorizado.' });
    return;
  }

  if (req.user.role !== 'ADMIN' && !req.user.isAdmin) {
    res.status(403).json({ error: 'Acesso negado. Privilégios insuficientes.' });
    return;
  }

  next();
};
