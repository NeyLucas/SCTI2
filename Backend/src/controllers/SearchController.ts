import { Response } from 'express';
import { prisma } from '../server';
import { hasUserPermission } from '../middlewares/rbacMiddleware';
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
    if (!req.user) {
      return res.status(401).json({ error: 'Não autorizado.' });
    }

    const results: SearchResult[] = [];
    const searchPromises: Promise<void>[] = [];

    // 1. Conhecimento
    if (hasUserPermission(req.user, 'knowledge', 'view')) {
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
    if (hasUserPermission(req.user, 'tasks', 'view')) {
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
    if (hasUserPermission(req.user, 'notices', 'view')) {
      const canViewDashboard = hasUserPermission(req.user, 'dashboard', 'view');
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
              link: canViewDashboard ? `/?viewNotice=${item.id}` : '/avisos'
            });
          });
        })
      );
    }

    // 4. Usuários
    if (hasUserPermission(req.user, 'users', 'view')) {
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

    // 5. Inventário: Senhas (Isolamento estrito por membro explícito de cofre, ZERO bypass de Admin)
    if (hasUserPermission(req.user, 'passwords', 'view')) {
      const currentUserId = req.user.userId;
      searchPromises.push(
        (async () => {
          const memberships = await prisma.passwordVaultMember.findMany({
            where: { userId: currentUserId },
            select: { vaultId: true },
          });
          const memberVaultIds = memberships.map((m) => m.vaultId);
          if (memberVaultIds.length === 0) return;

          const items = await prisma.password.findMany({
            where: {
              vaultId: { in: memberVaultIds },
              OR: [
                { title: { contains: query, mode: 'insensitive' } },
                { username: { contains: query, mode: 'insensitive' } },
                { url: { contains: query, mode: 'insensitive' } },
                { notes: { contains: query, mode: 'insensitive' } },
              ],
            },
            include: {
              category: true,
              vault: { select: { id: true, name: true } },
            },
            take: 10,
          });

          items.forEach((item) => {
            results.push({
              id: item.id,
              type: 'password',
              path: `Cofre: ${item.vault.name} > ${item.category.name}`,
              title: item.title,
              snippet: getSnippet(item.notes, query) || item.username || '',
              link: `/senhas?vault=${item.vaultId}&view=${item.id}`,
            });
          });
        })()
      );
    }

    // 6. Inventário: Wi-Fi
    if (hasUserPermission(req.user, 'wifis', 'view')) {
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
    if (hasUserPermission(req.user, 'inventory', 'view')) {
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

    // 8. Termos de Responsabilidade
    if (hasUserPermission(req.user, 'terms', 'view')) {
      const canViewInventory = hasUserPermission(req.user, 'inventory', 'view');
      const cleanDigits = query.replace(/\D/g, '');
      searchPromises.push(
        prisma.responsibilityTerm.findMany({
          where: {
            OR: [
              { recipientName: { contains: query, mode: 'insensitive' } },
              { recipientCpf: { contains: cleanDigits || query, mode: 'insensitive' } },
              { authCode: { contains: query, mode: 'insensitive' } },
              { deviceName: { contains: query, mode: 'insensitive' } },
              { serialOrImei: { contains: query, mode: 'insensitive' } },
            ]
          },
          include: {
            branch: { select: { name: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 8,
        }).then((items) => {
          items.forEach((item) => {
            results.push({
              id: item.id,
              type: 'term',
              path: `Termos de Posse${item.branch ? ` > ${item.branch.name}` : ''}`,
              title: `${item.authCode || `TR-${item.termNumber}`} · ${item.recipientName}`,
              snippet: `${item.deviceName}${item.serialOrImei ? ` | ${item.serialOrImei}` : ''}`,
              link: canViewInventory ? `/inventario?tab=terms&view=${item.id}` : `/termos?view=${item.id}`,
            });
          });
        })
      );
    }

    await Promise.all(searchPromises);

    return res.json(results);
  } catch (error) {
    console.error('Error in global search:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
