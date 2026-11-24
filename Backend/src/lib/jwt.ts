import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-key-fallback';

export interface TokenPayload {
  userId: string;
  role: string;
  profileId?: string | null;
  isSystemAdmin?: boolean;
  isAdmin?: boolean;
  departmentId?: string | null;
}

export const signToken = (
  userIdOrPayload: string | TokenPayload,
  role?: string,
  isAdmin: boolean = false
) => {
  const payload: TokenPayload =
    typeof userIdOrPayload === 'string'
      ? {
          userId: userIdOrPayload,
          role: role || 'APRENDIZ',
          isAdmin,
          isSystemAdmin: isAdmin,
        }
      : {
          ...userIdOrPayload,
          isAdmin: userIdOrPayload.isAdmin ?? userIdOrPayload.isSystemAdmin ?? false,
          isSystemAdmin: userIdOrPayload.isSystemAdmin ?? userIdOrPayload.isAdmin ?? false,
        };

  return jwt.sign(payload, JWT_SECRET, { expiresIn: '1d' });
};

export const verifyToken = (token: string): TokenPayload | null => {
  try {
    return jwt.verify(token, JWT_SECRET) as TokenPayload;
  } catch (error) {
    return null;
  }
};
