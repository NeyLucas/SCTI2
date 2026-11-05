import { Request, Response } from 'express';
import { prisma } from '../server';
import fs from 'fs';
import path from 'path';

export class ToolController {
  static async getTools(req: Request, res: Response) {
    try {
      const { search, categoryId, favoriteOnly } = req.query;

      const where: any = {};

      if (search) {
        where.OR = [
          { name: { contains: String(search), mode: 'insensitive' } },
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

      const tools = await prisma.internalTool.findMany({
        include: { category: true },
        where,
        orderBy: [
          { isFavorite: 'desc' },
          { category: { name: 'asc' } },
          { name: 'asc' },
        ],
      });

      return res.json(tools);
    } catch (error) {
      console.error('Erro ao buscar ferramentas:', error);
      return res.status(500).json({ error: 'Erro ao buscar ferramentas' });
    }
  }

  static async getCategories(req: Request, res: Response) {
    try {
      const categories = await prisma.toolCategory.findMany({ orderBy: { name: 'asc' } });
      return res.json(categories.map(c => ({ id: c.id, name: c.name })));
    } catch (error) {
      console.error('Erro ao buscar categorias de ferramentas:', error);
      return res.status(500).json({ error: 'Erro ao buscar categorias de ferramentas' });
    }
  }

  static async createTool(req: Request, res: Response) {
    try {
      const { name, description, categoryId, categoryName, version, externalUrl, isFavorite } = req.body;

      if (!name) {
        return res.status(400).json({ error: 'Nome da ferramenta é obrigatório' });
      }

      let fileUrl: string | null = null;
      let fileName: string | null = null;
      let fileSize: string | null = null;

      if (req.file) {
        fileUrl = `/uploads/${req.file.filename}`;
        fileName = req.file.originalname;
        const sizeInMb = (req.file.size / (1024 * 1024)).toFixed(2);
        fileSize = req.file.size > 1024 * 1024 ? `${sizeInMb} MB` : `${(req.file.size / 1024).toFixed(1)} KB`;
      }

      let finalCategoryId = categoryId;
      if (!finalCategoryId && categoryName) {
        let cat = await prisma.toolCategory.findUnique({ where: { name: String(categoryName).trim() } });
        if (!cat) cat = await prisma.toolCategory.create({ data: { name: String(categoryName).trim() } });
        finalCategoryId = cat.id;
      }
      if (!finalCategoryId) return res.status(400).json({ error: 'Categoria é obrigatória' });
      const tool = await prisma.internalTool.create({
        data: {
          name,
          description: description || null,
          categoryId: finalCategoryId,
          version: version || null,
          fileUrl,
          fileName,
          fileSize,
          externalUrl: externalUrl || null,
          isFavorite: isFavorite === 'true' || isFavorite === true,
        },
        include: {
          category: true,
        },
      });

      return res.status(201).json(tool);
    } catch (error) {
      console.error('Erro ao criar ferramenta:', error);
      return res.status(500).json({ error: 'Erro ao criar ferramenta' });
    }
  }

  static async updateTool(req: Request, res: Response) {
    try {
      const id = String(req.params.id);
      const { name, description, categoryId, categoryName, version, externalUrl, removeFile, isFavorite } = req.body;

      const existing = await prisma.internalTool.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ error: 'Ferramenta não encontrada' });
      }

      let fileUrl = existing.fileUrl;
      let fileName = existing.fileName;
      let fileSize = existing.fileSize;

      // Check if old file needs deletion
      if ((req.file || removeFile === 'true') && existing.fileUrl) {
        try {
          const filePath = path.join(process.cwd(), 'uploads', path.basename(existing.fileUrl));
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
        } catch (e) {
          console.warn('Não foi possível excluir arquivo anterior:', e);
        }
        if (removeFile === 'true') {
          fileUrl = null;
          fileName = null;
          fileSize = null;
        }
      }

      if (req.file) {
        fileUrl = `/uploads/${req.file.filename}`;
        fileName = req.file.originalname;
        const sizeInMb = (req.file.size / (1024 * 1024)).toFixed(2);
        fileSize = req.file.size > 1024 * 1024 ? `${sizeInMb} MB` : `${(req.file.size / 1024).toFixed(1)} KB`;
      }

      let finalCategoryId = categoryId;
      if (!finalCategoryId && categoryName) {
        let cat = await prisma.toolCategory.findUnique({ where: { name: String(categoryName).trim() } });
        if (!cat) cat = await prisma.toolCategory.create({ data: { name: String(categoryName).trim() } });
        finalCategoryId = cat.id;
      }
      const updated = await prisma.internalTool.update({
        where: { id },
        data: {
          name: name ?? existing.name,
          description: description !== undefined ? description : existing.description,
          categoryId: finalCategoryId || undefined,
          version: version !== undefined ? version : existing.version,
          externalUrl: externalUrl !== undefined ? externalUrl : existing.externalUrl,
          isFavorite: isFavorite !== undefined ? (isFavorite === 'true' || isFavorite === true) : existing.isFavorite,
          fileUrl,
          fileName,
          fileSize,
        },
        include: {
          category: true,
        },
      });

      return res.json(updated);
    } catch (error) {
      console.error('Erro ao atualizar ferramenta:', error);
      return res.status(500).json({ error: 'Erro ao atualizar ferramenta' });
    }
  }

  static async toggleFavorite(req: Request, res: Response) {
    try {
      const id = String(req.params.id);

      const existing = await prisma.internalTool.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ error: 'Ferramenta não encontrada' });
      }

      const updated = await prisma.internalTool.update({
        where: { id },
        data: {
          isFavorite: !existing.isFavorite,
        },
        include: {
          category: true,
        },
      });

      return res.json(updated);
    } catch (error) {
      console.error('Erro ao alternar favorito da ferramenta:', error);
      return res.status(500).json({ error: 'Erro ao alternar favorito da ferramenta' });
    }
  }

  static async deleteTool(req: Request, res: Response) {
    try {
      const id = String(req.params.id);

      const existing = await prisma.internalTool.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ error: 'Ferramenta não encontrada' });
      }

      if (existing.fileUrl) {
        try {
          const filePath = path.join(process.cwd(), 'uploads', path.basename(existing.fileUrl));
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
        } catch (e) {
          console.warn('Erro ao remover arquivo físico da ferramenta:', e);
        }
      }

      await prisma.internalTool.delete({ where: { id } });

      return res.json({ message: 'Ferramenta excluída com sucesso' });
    } catch (error) {
      console.error('Erro ao excluir ferramenta:', error);
      return res.status(500).json({ error: 'Erro ao excluir ferramenta' });
    }
  }
}
