import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { verifyToken } from './jwt';

interface AuthSocket extends Socket {
  user?: {
    userId: string;
    role: string;
  };
}

let io: SocketIOServer;

export const initSocket = (server: HttpServer) => {
  io = new SocketIOServer(server, {
    cors: {
      origin: (origin, callback) => {
        // Permite qualquer origem refletindo o header, fundamental para o Firefox não bloquear CORS no localhost
        callback(null, true);
      },
      credentials: true,
      methods: ['GET', 'POST']
    }
  });

  io.use((socket: AuthSocket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) {
      return next(new Error('Authentication error: Token missing'));
    }
    
    const decoded = verifyToken(token);
    if (!decoded) {
      return next(new Error('Authentication error: Invalid token'));
    }

    socket.user = decoded;
    next();
  });

  io.on('connection', (socket: AuthSocket) => {
    const userId = socket.user?.userId;
    if (userId) {
      // Connect to personal room for private messages
      socket.join(userId);
      console.log(`User connected to socket: ${userId}`);
    }

    socket.on('disconnect', () => {
      console.log(`User disconnected from socket: ${userId}`);
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) {
    throw new Error('Socket.io is not initialized');
  }
  return io;
};
