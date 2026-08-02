import { Request, Response } from 'express';
import { prisma } from '../server';
import { z } from 'zod';

const linkSchema = z.object({
  title: z.string().min(1, 'Título é obrigatório'),
  url: z.string().min(1, 'URL é obrigatória'),
  category: z.string().default('Geral'),
  description: z.string().optional().nullable(),
  isFavorite: z.boolean().optional().default(false),
});

export class LinkController {
  static async getLinks(req: Request, res: Response) {
    try {
      const { search, category, favoriteOnly } = req.query;

      const where: any = {};

      if (search) {
        where.OR = [
          { title: { contains: String(search), mode: 'insensitive' } },
          { url: { contains: String(search), mode: 'insensitive' } },
          { description: { contains: String(search), mode: 'insensitive' } },
          { category: { contains: String(search), mode: 'insensitive' } },
        ];
      }

      if (category && category !== 'ALL') {
        where.category = String(category);
      }

      if (favoriteOnly === 'true') {
        where.isFavorite = true;
      }

      const links = await prisma.quickLink.findMany({
        where,
        orderBy: [
          { isFavorite: 'desc' },
          { createdAt: 'desc' },
        ],
      });

      return res.json(links);
    } catch (error) {
      console.error('Erro ao buscar links úteis:', error);
      return res.status(500).json({ error: 'Erro ao buscar links úteis' });
    }
  }

  static async getCategories(req: Request, res: Response) {
    try {
      const links = await prisma.quickLink.findMany({
        select: { category: true },
      });

      const categoryCounts: Record<string, number> = {};
      links.forEach((l: { category: string }) => {
        const cat = l.category || 'Geral';
        categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
      });

      const categories = Object.keys(categoryCounts).map((name) => ({
        name,
        count: categoryCounts[name],
      }));

      return res.json(categories);
    } catch (error) {
      console.error('Erro ao buscar categorias de links:', error);
      return res.status(500).json({ error: 'Erro ao buscar categorias de links' });
    }
  }

  static async createLink(req: Request, res: Response) {
    try {
      const data = linkSchema.parse(req.body);

      const link = await prisma.quickLink.create({
        data: {
          title: data.title,
          url: data.url,
          category: data.category || 'Geral',
          description: data.description || null,
          isFavorite: data.isFavorite || false,
        },
      });

      return res.status(201).json(link);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.issues[0]?.message || 'Dados inválidos' });
      }
      console.error('Erro ao criar link útil:', error);
      return res.status(500).json({ error: 'Erro ao criar link útil' });
    }
  }

  static async updateLink(req: Request, res: Response) {
    try {
      const id = String(req.params.id);
      const data = linkSchema.partial().parse(req.body);

      const existing = await prisma.quickLink.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ error: 'Link não encontrado' });
      }

      const updated = await prisma.quickLink.update({
        where: { id },
        data,
      });

      return res.json(updated);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.issues[0]?.message || 'Dados inválidos' });
      }
      console.error('Erro ao atualizar link:', error);
      return res.status(500).json({ error: 'Erro ao atualizar link' });
    }
  }

  static async toggleFavorite(req: Request, res: Response) {
    try {
      const id = String(req.params.id);

      const existing = await prisma.quickLink.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ error: 'Link não encontrado' });
      }

      const updated = await prisma.quickLink.update({
        where: { id },
        data: { isFavorite: !existing.isFavorite },
      });

      return res.json(updated);
    } catch (error) {
      console.error('Erro ao alternar favorito do link:', error);
      return res.status(500).json({ error: 'Erro ao alternar favorito' });
    }
  }

  static async deleteLink(req: Request, res: Response) {
    try {
      const id = String(req.params.id);

      const existing = await prisma.quickLink.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ error: 'Link não encontrado' });
      }

      await prisma.quickLink.delete({ where: { id } });

      return res.json({ message: 'Link excluído com sucesso' });
    } catch (error) {
      console.error('Erro ao excluir link:', error);
      return res.status(500).json({ error: 'Erro ao excluir link' });
    }
  }
}
