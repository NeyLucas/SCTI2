import { Request, Response } from 'express';
import { prisma } from '../server';
import { z } from 'zod';

const linkSchema = z.object({
  title: z.string().min(1, 'Título é obrigatório'),
  url: z.string().min(1, 'URL é obrigatória'),
  categoryId: z.string().optional(),
      categoryName: z.string().optional(),
  description: z.string().optional().nullable(),
  isFavorite: z.boolean().optional().default(false),
});

export class LinkController {
  static async getLinks(req: Request, res: Response) {
    try {
      const { search, categoryId, favoriteOnly } = req.query;

      const where: any = {};

      if (search) {
        where.OR = [
          { title: { contains: String(search), mode: 'insensitive' } },
          { url: { contains: String(search), mode: 'insensitive' } },
          { description: { contains: String(search), mode: 'insensitive' } },
          { category: { name: { contains: String(search), mode: 'insensitive' } } },
        ];
      }

      if (categoryId && categoryId !== 'ALL') {
        where.categoryId = String(categoryId);
      }

      if (favoriteOnly === 'true') {
        where.isFavorite = true;
      }

      const links = await prisma.quickLink.findMany({
        include: { category: true },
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
      const categories = await prisma.linkCategory.findMany({ orderBy: { name: 'asc' } });
      return res.json(categories.map(c => ({ id: c.id, name: c.name })));
    } catch (error) {
      console.error('Erro ao buscar categorias de links:', error);
      return res.status(500).json({ error: 'Erro ao buscar categorias de links' });
    }
  }

  static async createLink(req: Request, res: Response) {
    try {
      const { categoryId, categoryName, ...rest } = req.body;
      const data = linkSchema.parse(rest);

      let finalCategoryId = categoryId;
      if (!finalCategoryId && categoryName) {
        let cat = await prisma.linkCategory.findUnique({ where: { name: String(categoryName).trim() } });
        if (!cat) cat = await prisma.linkCategory.create({ data: { name: String(categoryName).trim() } });
        finalCategoryId = cat.id;
      }
      if (!finalCategoryId) return res.status(400).json({ error: 'Categoria é obrigatória' });
      const link = await prisma.quickLink.create({
        data: {
          title: data.title,
          url: data.url,
          categoryId: finalCategoryId,
          description: data.description || null,
          isFavorite: data.isFavorite || false,
        },
        include: {
          category: true,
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
      const { categoryId, categoryName, ...rest } = req.body;
      const data = linkSchema.partial().parse(rest);

      const existing = await prisma.quickLink.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ error: 'Link não encontrado' });
      }

      let finalCategoryId = categoryId;
      if (!finalCategoryId && categoryName) {
        let cat = await prisma.linkCategory.findUnique({ where: { name: String(categoryName).trim() } });
        if (!cat) cat = await prisma.linkCategory.create({ data: { name: String(categoryName).trim() } });
        finalCategoryId = cat.id;
      }
      const updated = await prisma.quickLink.update({
        where: { id },
        data: {
          title: data.title ?? existing.title,
          url: data.url ?? existing.url,
          categoryId: finalCategoryId || existing.categoryId,
          description: data.description !== undefined ? data.description : existing.description,
          isFavorite: data.isFavorite !== undefined ? data.isFavorite : existing.isFavorite,
        },
        include: {
          category: true,
        },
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
        include: {
          category: true,
        },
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
