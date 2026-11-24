import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { verifyToken } from './jwt';
import { getProfilesMap, getUserAuthState } from '../middlewares/rbacMiddleware';

const PERMISSION_ROOMS = ['notices', 'tasks', 'users', 'messages', 'dashboard'] as const;

interface AuthSocket extends Socket {
  user?: {
    userId: string;
    role: string;
    profileId: string | null;
    isSystemAdmin: boolean;
    permissions: Record<string, string[]>;
  };
}

let io: SocketIOServer;

export const initSocket = (server: HttpServer) => {
  io = new SocketIOServer(server, {
    cors: {
      origin: (_origin, callback) => {
        // Permite qualquer origem refletindo o header, fundamental para o Firefox não bloquear CORS no localhost
        callback(null, true);
      },
      credentials: true,
      methods: ['GET', 'POST'],
    },
  });

  io.use(async (socket: AuthSocket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) {
        return next(new Error('Authentication error: Token missing'));
      }

      const decoded = verifyToken(token);
      if (!decoded) {
        return next(new Error('Authentication error: Invalid token'));
      }

      const userState = await getUserAuthState(decoded.userId);
      if (!userState || userState.status === 'INACTIVE') {
        return next(new Error('Authentication error: User inactive or not found'));
      }

      const profilesMap = await getProfilesMap();
      const profile =
        (userState.profileId && profilesMap.byId[userState.profileId]) ||
        profilesMap.byLegacyRole[userState.role] ||
        null;

      socket.user = {
        userId: userState.id,
        role: userState.role,
        profileId: userState.profileId ?? profile?.id ?? null,
        isSystemAdmin: Boolean(profile?.isSystemAdmin),
        permissions: profile?.permissions || {},
      };

      return next();
    } catch (error) {
      return next(new Error('Authentication error'));
    }
  });

  io.on('connection', (socket: AuthSocket) => {
    const userId = socket.user?.userId;
    if (userId) {
      socket.join(userId);
      const isSystemAdmin = Boolean(socket.user?.isSystemAdmin);
      const permissions = socket.user?.permissions || {};

      for (const res of PERMISSION_ROOMS) {
        if (isSystemAdmin || Boolean(permissions?.[res]?.includes('view'))) {
          socket.join(`perm:${res}`);
        }
      }
      console.log(`User connected to socket: ${userId}`);
    }

    socket.on('disconnect', () => {
      console.log(`User disconnected from socket: ${userId}`);
    });
  });

  return io;
};

export const disconnectUserSockets = (userId: string) => {
  if (!io || !userId) return;
  try {
    io.in(userId).disconnectSockets(true);
  } catch (err) {
    console.warn('Erro ao desconectar sockets do usuário:', err);
  }
};

export const syncConnectedSocketRooms = async (targetUserId?: string) => {
  if (!io) return;
  try {
    const sockets = Array.from(io.sockets.sockets.values()) as AuthSocket[];
    const profilesMap = await getProfilesMap();

    for (const s of sockets) {
      const uid = s.user?.userId;
      if (!uid) continue;
      if (targetUserId && uid !== targetUserId) continue;

      const userState = await getUserAuthState(uid);
      if (!userState || userState.status === 'INACTIVE') {
        s.disconnect(true);
        continue;
      }

      const profile =
        (userState.profileId && profilesMap.byId[userState.profileId]) ||
        profilesMap.byLegacyRole[userState.role] ||
        null;
      const isSystemAdmin = Boolean(profile?.isSystemAdmin);
      const permissions = profile?.permissions || {};

      s.user = {
        userId: userState.id,
        role: userState.role,
        profileId: userState.profileId ?? profile?.id ?? null,
        isSystemAdmin,
        permissions,
      };

      for (const res of PERMISSION_ROOMS) {
        const room = `perm:${res}`;
        if (isSystemAdmin || Boolean(permissions?.[res]?.includes('view'))) {
          s.join(room);
        } else {
          s.leave(room);
        }
      }
    }
  } catch (err) {
    console.warn('Erro ao sincronizar salas Socket.IO:', err);
  }
};

export const getIO = () => {
  if (!io) {
    throw new Error('Socket.io is not initialized');
  }
  return io;
};
