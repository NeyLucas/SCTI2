import 'express-async-errors';
import express, { Request, Response, NextFunction } from 'express';
import { createServer } from 'http';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import path from 'path';
import authRoutes from './routes/authRoutes';
import userRoutes from './routes/userRoutes';
import taskRoutes from './routes/taskRoutes';
import reminderRoutes from './routes/reminderRoutes';
import dashboardRoutes from './routes/dashboardRoutes';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { initSocket } from './lib/socket';
import { initCronJobs } from './jobs/cleanupJobs';
import { ensureDatabaseSchema } from './lib/dbInit';
import noticeRoutes from './routes/noticeRoutes';
import messageRoutes from './routes/messageRoutes';
import adminRoutes from './routes/adminRoutes';
import wifiRoutes from './routes/wifiRoutes';
import passwordRoutes from './routes/passwordRoutes';
import passwordVaultRoutes from './routes/passwordVaultRoutes';
import ipRoutes from './routes/ipRoutes';
import networkRoutes from './routes/networkRoutes';
import inventoryRoutes from './routes/inventoryRoutes';
import settingsRoutes from './routes/settingsRoutes';
import knowledgeRoutes from './routes/knowledgeRoutes';
import linkRoutes from './routes/linkRoutes';
import toolRoutes from './routes/toolRoutes';
import fileRoutes from './routes/fileRoutes';
import auxiliaryRoutes from './routes/auxiliaryRoutes';
import notificationRoutes from './routes/notificationRoutes';
import searchRoutes from './routes/searchRoutes';
import termRoutes from './routes/termRoutes';
import contractRoutes from './routes/contractRoutes';
import printingRoutes from './routes/printingRoutes';
import shareRoutes from './routes/shareRoutes';
import accessProfileRoutes from './routes/accessProfileRoutes';
import { requireAuth } from './middlewares/authMiddleware';
import { requirePermission } from './middlewares/rbacMiddleware';
import { serveProtectedUpload } from './controllers/protectedUploadController';

dotenv.config();

const app = express();
const server = createServer(app);

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
export const prisma = new PrismaClient({ adapter });

initSocket(server);
initCronJobs();

// Confia estritamente no Proxy Reverso local (IIS na mesma máquina: 127.0.0.1 / ::1)
app.set('trust proxy', 'loopback');
app.set('etag', false);
app.use(cors());
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  contentSecurityPolicy: false, // Necessário para não bloquear os scripts do React (Vite)
}));
if (process.env.NODE_ENV === 'production') {
  // Em produção, ignora requisições de sucesso (2xx/3xx) para evitar acúmulo em disco com polling
  app.use(morgan('combined', {
    skip: (req, res) => res.statusCode < 400
  }));
} else {
  app.use(morgan('dev'));
}
app.use(express.json());

// Prevenir cache HTTP estático do navegador para endpoints de API
app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Surrogate-Control', 'no-store');
  next();
});

// Arquivos sensíveis exigem JWT + permissão RBAC (nunca expostos no express.static público)
app.get('/uploads/terms/:filename', requireAuth, requirePermission('terms', 'view'), serveProtectedUpload('terms'));
app.get('/uploads/contracts/:filename', requireAuth, requirePermission('contracts', 'view'), serveProtectedUpload('contracts'));

// Barreira anti-bypass para pastas protegidas antes do static público
// (URL encoding, barra invertida, pontos/espaços finais Win32, nomes curtos 8.3 '~' e streams ':')
app.use('/uploads', (req, res, next) => {
  let decoded = req.path;
  try {
    decoded = decodeURIComponent(req.path);
  } catch {
    return res.status(400).json({ error: 'Caminho inválido.' });
  }
  const normalized = path.posix.normalize(decoded.replace(/\\/g, '/'));
  const segments = normalized.split('/').filter(Boolean);
  const hasBlockedSegment = segments.some((seg) => {
    const cleaned = seg.replace(/[. ]+$/, '').toLowerCase();
    return (
      cleaned === 'terms' ||
      cleaned === 'contracts' ||
      seg.includes('~') ||
      seg.includes(':')
    );
  });

  if (hasBlockedSegment) {
    return res.status(403).json({ error: 'Acesso negado.' });
  }
  next();
});

// Servir arquivos estáticos da pasta uploads (ex.: brand e avatares)
app.use('/uploads', express.static(path.join(__dirname, '../uploads'), {
  setHeaders: (res, filePath) => {
    if (res.req.query.download) {
      const originalName = res.req.query.filename 
        ? String(res.req.query.filename) 
        : (filePath.split(/[/\\]/).pop() || 'download');
      const safeName = originalName.replace(/["\r\n\/\\]/g, '_');
      const encodedName = encodeURIComponent(originalName);
      // Suporta nomes acentuados com UTF-8 e preserva caracteres especiais
      res.set('Content-Disposition', `attachment; filename="${safeName}"; filename*=UTF-8''${encodedName}`);
    }
  }
}));

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/notices', noticeRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/wifi', wifiRoutes);
app.use('/api/passwords', passwordRoutes);
app.use('/api/password-vaults', passwordVaultRoutes);
app.use('/api/ips', ipRoutes);
app.use('/api/network', networkRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/knowledge', knowledgeRoutes);
app.use('/api/terms', termRoutes);
app.use('/api/links', linkRoutes);
app.use('/api/tools', toolRoutes);
app.use('/api/files', fileRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/contracts', contractRoutes);
app.use('/api/printing', printingRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/share', shareRoutes);
app.use('/api/access-profiles', accessProfileRoutes);
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date() });
});

app.use('/api', auxiliaryRoutes);

// Serve frontend estático em produção
const frontendDistPath = path.join(__dirname, '../../Frontend/dist');
app.use(express.static(frontendDistPath));

app.get('*', (req, res, next) => {
  // Ignorar chamadas para /api que caírem aqui por engano
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(frontendDistPath, 'index.html'));
});

import { z } from 'zod';

// Global Error Handler
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error(err);
  if (err instanceof z.ZodError) {
    const errorMsg = err.issues.map(i => i.message).join(', ');
    return res.status(400).json({
      status: 'error',
      error: errorMsg || 'Dados de entrada inválidos.',
      issues: err.issues,
    });
  }
  res.status(500).json({
    status: 'error',
    error: err.message || 'Internal Server Error',
    message: err.message || 'Internal Server Error',
  });
});

const PORT = process.env.PORT || 3000;
ensureDatabaseSchema(prisma).finally(() => {
  server.listen(PORT, () => {
    console.log(`🚀 Servidor SCTI rodando na porta ${PORT}`);
  });
});
