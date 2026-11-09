import { Request, Response } from 'express';
import { prisma } from '../server';
import { checkPermission } from '../middlewares/rbacMiddleware';
import { AuthRequest } from '../middlewares/authMiddleware';

export interface SearchResult {
  id: string;
  type: string;
  path: string;
  title: string;
  snippet?: string;
  link: string;
}

const getSnippet = (text: string | null | undefined, query: string): string => {
  if (!text) return '';
  const index = text.toLowerCase().indexOf(query.toLowerCase());
  if (index === -1) return '';
  const start = Math.max(0, index - 40);
  const end = Math.min(text.length, index + query.length + 40);
  let snippet = text.substring(start, end);
  if (start > 0) snippet = '...' + snippet;
  if (end < text.length) snippet = snippet + '...';
  return snippet;
};

export const globalSearch = async (req: AuthRequest, res: Response) => {
  try {
    const q = req.query.q as string;
    if (!q || q.trim() === '') {
      return res.json([]);
    }
    
    const query = q.trim();
    const userRole = req.user?.role;
    const isAdmin = req.user?.isAdmin;

    if (!userRole) {
      return res.status(401).json({ error: 'Não autorizado.' });
    }

    const results: SearchResult[] = [];

    // Promessas para busca paralela (só roda se tiver permissão)
    const searchPromises: Promise<void>[] = [];

    // 1. Conhecimento
    if (await checkPermission(userRole, isAdmin, 'knowledge_base', 'view')) {
      searchPromises.push(
        prisma.knowledgeArticle.findMany({
          where: {
            OR: [
              { title: { contains: query, mode: 'insensitive' } },
              { content: { contains: query, mode: 'insensitive' } }
            ]
          },
          include: { category: true },
          take: 10
        }).then(items => {
          items.forEach(item => {
            const isTitleMatch = item.title.toLowerCase().includes(query.toLowerCase());
            results.push({
              id: item.id,
              type: 'knowledge',
              path: `Base de Conhecimento > ${item.category.name}`,
              title: item.title,
              snippet: isTitleMatch ? undefined : getSnippet(item.content, query),
              link: `/conhecimento?view=${item.id}`
            });
          });
        })
      );
    }

    // 2. Tarefas / Chamados
    if (await checkPermission(userRole, isAdmin, 'tasks', 'view')) {
      searchPromises.push(
        prisma.taskRequest.findMany({
          where: {
            OR: [
              { title: { contains: query, mode: 'insensitive' } },
              { description: { contains: query, mode: 'insensitive' } }
            ]
          },
          take: 10
        }).then(items => {
          items.forEach(item => {
            const isTitleMatch = item.title.toLowerCase().includes(query.toLowerCase());
            results.push({
              id: item.id,
              type: 'task',
              path: `Tarefas e Chamados`,
              title: item.title,
              snippet: isTitleMatch ? undefined : getSnippet(item.description, query),
              link: `/tarefas?view=${item.id}`
            });
          });
        })
      );
    }

    // 3. Avisos
    if (await checkPermission(userRole, isAdmin, 'notices', 'view')) {
      searchPromises.push(
        prisma.notice.findMany({
          where: {
            OR: [
              { title: { contains: query, mode: 'insensitive' } },
              { content: { contains: query, mode: 'insensitive' } }
            ]
          },
          take: 10
        }).then(items => {
          items.forEach(item => {
            const isTitleMatch = item.title.toLowerCase().includes(query.toLowerCase());
            results.push({
              id: item.id,
              type: 'notice',
              path: `Avisos`,
              title: item.title,
              snippet: isTitleMatch ? undefined : getSnippet(item.content, query),
              link: `/?viewNotice=${item.id}`
            });
          });
        })
      );
    }

    // 4. Usuários
    if (await checkPermission(userRole, isAdmin, 'users', 'view')) {
      searchPromises.push(
        prisma.user.findMany({
          where: {
            OR: [
              { name: { contains: query, mode: 'insensitive' } },
              { email: { contains: query, mode: 'insensitive' } }
            ]
          },
          take: 5
        }).then(items => {
          items.forEach(item => {
            results.push({
              id: item.id,
              type: 'user',
              path: `Gerenciar Usuários`,
              title: item.name,
              snippet: item.email,
              link: `/usuarios?view=${item.id}`
            });
          });
        })
      );
    }

    // 5. Inventário: Senhas
    if (await checkPermission(userRole, isAdmin, 'passwords', 'view')) {
      searchPromises.push(
        prisma.password.findMany({
          where: {
            OR: [
              { title: { contains: query, mode: 'insensitive' } },
              { username: { contains: query, mode: 'insensitive' } },
              { url: { contains: query, mode: 'insensitive' } },
              { notes: { contains: query, mode: 'insensitive' } }
            ]
          },
          include: { category: true },
          take: 10
        }).then(items => {
          items.forEach(item => {
            results.push({
              id: item.id,
              type: 'password',
              path: `TI & Inventário > Senhas Corporativas > ${item.category.name}`,
              title: item.title,
              snippet: getSnippet(item.notes, query) || item.username || '',
              link: `/senhas?view=${item.id}`
            });
          });
        })
      );
    }

    // 6. Inventário: Wi-Fi
    if (await checkPermission(userRole, isAdmin, 'wifis', 'view')) {
      searchPromises.push(
        prisma.wifi.findMany({
          where: {
            OR: [
              { ssid: { contains: query, mode: 'insensitive' } },
              { sector: { contains: query, mode: 'insensitive' } }
            ]
          },
          include: { branch: true },
          take: 5
        }).then(items => {
          items.forEach(item => {
            results.push({
              id: item.id,
              type: 'wifi',
              path: `TI & Inventário > Wi-Fi > ${item.branch.name}`,
              title: item.ssid,
              snippet: `Setor: ${item.sector}`,
              link: `/wifi?view=${item.id}`
            });
          });
        })
      );
    }

    // 7. Inventário: Alocações / Dispositivos
    if (await checkPermission(userRole, isAdmin, 'inventory', 'view')) {
      searchPromises.push(
        prisma.inventoryAllocation.findMany({
          where: {
            OR: [
              { recipient: { contains: query, mode: 'insensitive' } },
              { rca: { contains: query, mode: 'insensitive' } },
              { remoteUser: { contains: query, mode: 'insensitive' } },
              { phoneNumber: { contains: query, mode: 'insensitive' } },
              { item: { name: { contains: query, mode: 'insensitive' } } }
            ]
          },
          include: { branch: true, item: true },
          take: 5
        }).then(items => {
          items.forEach(item => {
            results.push({
              id: item.id,
              type: 'inventory',
              path: `TI & Inventário > Alocações${item.branch ? ` > ${item.branch.name}` : ''}`,
              title: item.item.name,
              snippet: `Custódia: ${item.recipient}${item.phoneNumber ? ` | Linha: ${item.phoneNumber}` : ''}`,
              link: `/inventario?allocation=${item.id}`
            });
          });
        })
      );
    }

    // Esperar todas as buscas terminarem
    await Promise.all(searchPromises);

    res.json(results);
  } catch (error) {
    console.error('Error in global search:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
