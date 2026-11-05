import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-key-fallback';

export const signToken = (userId: string, role: string, isAdmin: boolean = false) => {
  return jwt.sign({ userId, role, isAdmin }, JWT_SECRET, { expiresIn: '1d' });
};

export const verifyToken = (token: string) => {
  try {
    return jwt.verify(token, JWT_SECRET) as { userId: string; role: string; isAdmin: boolean };
  } catch (error) {
    return null;
  }
};
