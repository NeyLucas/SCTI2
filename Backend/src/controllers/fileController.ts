import { Request, Response } from 'express';
import { prisma } from '../server';
import { AuthRequest } from '../middlewares/authMiddleware';
import fs from 'fs';
import path from 'path';

function getFileTypeFromExt(filename: string): string {
  const ext = path.extname(filename).toLowerCase().replace('.', '');
  if (['pdf'].includes(ext)) return 'pdf';
  if (['ps1', 'bat', 'sh', 'cmd', 'py', 'vbs'].includes(ext)) return 'script';
  if (['vsdx', 'vsd', 'drawio', 'drawio.svg', 'fig'].includes(ext)) return 'diagram';
  if (['png', 'jpg', 'jpeg', 'svg', 'webp', 'gif', 'ico'].includes(ext)) return 'image';
  if (['doc', 'docx', 'xls', 'xlsx', 'csv', 'ppt', 'pptx', 'txt'].includes(ext)) return 'document';
  if (['zip', 'rar', '7z', 'tar', 'gz', 'iso'].includes(ext)) return 'archive';
  return 'other';
}

export class FileController {
  static async getFiles(req: Request, res: Response) {
    try {
      const { search, categoryId, type, favoriteOnly } = req.query;

      const where: any = {};

      if (search) {
        where.OR = [
          { name: { contains: String(search), mode: 'insensitive' } },
          { originalName: { contains: String(search), mode: 'insensitive' } },
          { description: { contains: String(search), mode: 'insensitive' } },
          { category: { name: { contains: String(search), mode: 'insensitive' } } },
        ];
      }

      if (categoryId && categoryId !== 'ALL') {
        where.categoryId = String(categoryId);
      }

      if (type && type !== 'ALL') {
        where.fileType = String(type);
      }

      if (favoriteOnly === 'true') {
        where.isFavorite = true;
      }

      const files = await prisma.sharedFile.findMany({
        where,
        include: {
          category: true,
          uploadedBy: {
            select: { id: true, name: true, role: true, avatar: true },
          },
        },
        orderBy: [
          { isFavorite: 'desc' },
          { createdAt: 'desc' },
        ],
      });

      return res.json(files);
    } catch (error) {
      console.error('Erro ao buscar arquivos compartilhados:', error);
      return res.status(500).json({ error: 'Erro ao buscar arquivos compartilhados' });
    }
  }

  static async getCategories(req: Request, res: Response) {
    try {
      const categories = await prisma.fileCategory.findMany({ orderBy: { name: 'asc' } });
      return res.json(categories.map((c) => ({ id: c.id, name: c.name })));
    } catch (error) {
      console.error('Erro ao buscar categorias de arquivos:', error);
      return res.status(500).json({ error: 'Erro ao buscar categorias de arquivos' });
    }
  }

  static async createFile(req: Request, res: Response) {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Nenhum arquivo enviado' });
      }

      const userId = (req as any).user?.userId;
      if (!userId) {
        return res.status(401).json({ error: 'Não autorizado' });
      }

      const { name, categoryId, categoryName, description, isFavorite } = req.body;
      const originalName = req.file.originalname;
      const fileUrl = `/uploads/${req.file.filename}`;
      const sizeInMb = (req.file.size / (1024 * 1024)).toFixed(2);
      const fileSize = req.file.size > 1024 * 1024 ? `${sizeInMb} MB` : `${(req.file.size / 1024).toFixed(1)} KB`;
      const fileType = getFileTypeFromExt(originalName);

      let finalCategoryId = categoryId;
      if (!finalCategoryId && categoryName) {
        let cat = await prisma.fileCategory.findUnique({ where: { name: String(categoryName).trim() } });
        if (!cat) cat = await prisma.fileCategory.create({ data: { name: String(categoryName).trim() } });
        finalCategoryId = cat.id;
      }
      if (!finalCategoryId) return res.status(400).json({ error: 'Categoria é obrigatória' });

      const file = await prisma.sharedFile.create({
        data: {
          name: name ? String(name).trim() : originalName,
          originalName,
          fileUrl,
          fileSize,
          fileType,
          categoryId: finalCategoryId,
          description: description ? String(description).trim() : null,
          isFavorite: isFavorite === 'true' || isFavorite === true,
          uploadedById: userId,
        },
        include: {
          uploadedBy: {
            select: { id: true, name: true, role: true, avatar: true },
          },
          category: true,
        },
      });

      return res.status(201).json(file);
    } catch (error) {
      console.error('Erro ao fazer upload de arquivo compartilhado:', error);
      return res.status(500).json({ error: 'Erro ao fazer upload de arquivo' });
    }
  }

  static async updateFile(req: Request, res: Response) {
    try {
      const id = String(req.params.id);
      const { name, categoryId, categoryName, description, isFavorite } = req.body;

      const existing = await prisma.sharedFile.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ error: 'Arquivo não encontrado' });
      }

      let finalCategoryId = categoryId;
      if (!finalCategoryId && categoryName) {
        let cat = await prisma.fileCategory.findUnique({ where: { name: String(categoryName).trim() } });
        if (!cat) cat = await prisma.fileCategory.create({ data: { name: String(categoryName).trim() } });
        finalCategoryId = cat.id;
      }
      const updated = await prisma.sharedFile.update({
        where: { id },
        data: {
          name: name !== undefined ? String(name).trim() : existing.name,
          categoryId: finalCategoryId || undefined,
          description: description !== undefined ? String(description).trim() : existing.description,
          isFavorite: isFavorite !== undefined ? (isFavorite === 'true' || isFavorite === true) : existing.isFavorite,
        },
        include: {
          uploadedBy: {
            select: { id: true, name: true, role: true, avatar: true },
          },
          category: true,
        },
      });

      return res.json(updated);
    } catch (error) {
      console.error('Erro ao atualizar dados do arquivo:', error);
      return res.status(500).json({ error: 'Erro ao atualizar dados do arquivo' });
    }
  }

  static async toggleFavorite(req: Request, res: Response) {
    try {
      const id = String(req.params.id);

      const existing = await prisma.sharedFile.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ error: 'Arquivo não encontrado' });
      }

      const updated = await prisma.sharedFile.update({
        where: { id },
        data: {
          isFavorite: !existing.isFavorite,
        },
        include: {
          uploadedBy: {
            select: { id: true, name: true, role: true, avatar: true },
          },
          category: true,
        },
      });

      return res.json(updated);
    } catch (error) {
      console.error('Erro ao alternar favorito do arquivo:', error);
      return res.status(500).json({ error: 'Erro ao alternar favorito do arquivo' });
    }
  }

  static async deleteFile(req: Request, res: Response) {
    try {
      const id = String(req.params.id);

      const existing = await prisma.sharedFile.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ error: 'Arquivo não encontrado' });
      }

      if (existing.fileUrl) {
        try {
          const filePath = path.join(process.cwd(), 'uploads', path.basename(existing.fileUrl));
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
        } catch (e) {
          console.warn('Erro ao remover arquivo físico do repositório:', e);
        }
      }

      await prisma.sharedFile.delete({ where: { id } });

      return res.json({ message: 'Arquivo excluído com sucesso' });
    } catch (error) {
      console.error('Erro ao excluir arquivo compartilhado:', error);
      return res.status(500).json({ error: 'Erro ao excluir arquivo' });
    }
  }
}
