import { Request, Response } from 'express';
import { prisma } from '../server';
import { AuthRequest } from '../middlewares/authMiddleware';
import fs from 'fs';
import path from 'path';

export class KnowledgeController {
  
  // Listar artigos com filtros de busca, categoria e tags
  async listArticles(req: Request, res: Response) {
    try {
      const { search, categoryId, tag } = req.query;

      const where: any = {};

      if (categoryId && categoryId !== 'ALL') {
        where.categoryId = String(categoryId);
      }

      if (tag) {
        where.tags = {
          has: String(tag)
        };
      }

      if (search) {
        const query = String(search).toLowerCase();
        where.OR = [
          { title: { contains: query, mode: 'insensitive' } },
          { content: { contains: query, mode: 'insensitive' } },
          { tags: { has: query } }
        ];
      }

      const articles = await prisma.knowledgeArticle.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        include: {
          category: true,
          author: {
            select: { id: true, name: true, role: true, avatar: true }
          },
          attachments: true
        }
      });

      return res.json(articles);
    } catch (error) {
      console.error('Error fetching knowledge articles:', error);
      return res.status(500).json({ error: 'Erro ao buscar artigos da base de conhecimento' });
    }
  }

  // Buscar artigo por ID (e incrementar contagem de visualizações)
  async getArticleById(req: Request, res: Response) {
    try {
      const id = String(req.params.id);

      const article = await prisma.knowledgeArticle.update({
        where: { id },
        data: {
          views: { increment: 1 }
        },
        include: {
          category: true,
          author: {
            select: { id: true, name: true, role: true, avatar: true }
          },
          attachments: true
        }
      });

      if (!article) {
        return res.status(404).json({ error: 'Artigo não encontrado' });
      }

      return res.json(article);
    } catch (error) {
      console.error('Error fetching article detail:', error);
      return res.status(500).json({ error: 'Erro ao buscar detalhes do artigo' });
    }
  }

  // Criar novo artigo com anexos
  async createArticle(req: AuthRequest, res: Response) {
    try {
      const authorId = req.user?.userId;
      if (!authorId) return res.status(401).json({ error: 'Não autorizado' });

      const { title, content, categoryId, categoryName, tags } = req.body;
      const files = req.files as Express.Multer.File[];

      if (!title || !content) {
        return res.status(400).json({ error: 'Título e conteúdo são obrigatórios' });
      }

      let finalCategoryId = categoryId;

      // Se passou o nome de uma nova categoria, cria ou busca
      if (!finalCategoryId && categoryName) {
        const cat = await prisma.knowledgeCategory.upsert({
          where: { name: categoryName.trim() },
          update: {},
          create: { name: categoryName.trim() }
        });
        finalCategoryId = cat.id;
      }

      if (!finalCategoryId) {
        // Categoria padrão caso não enviada
        const defaultCat = await prisma.knowledgeCategory.upsert({
          where: { name: 'Procedimentos (SOP)' },
          update: {},
          create: { name: 'Procedimentos (SOP)' }
        });
        finalCategoryId = defaultCat.id;
      }

      // Processar tags
      let parsedTags: string[] = [];
      if (Array.isArray(tags)) {
        parsedTags = tags.map(t => String(t).trim()).filter(Boolean);
      } else if (typeof tags === 'string') {
        try {
          const parsed = JSON.parse(tags);
          if (Array.isArray(parsed)) parsedTags = parsed.map(t => String(t).trim()).filter(Boolean);
        } catch {
          parsedTags = tags.split(',').map(t => t.trim()).filter(Boolean);
        }
      }

      const article = await prisma.knowledgeArticle.create({
        data: {
          title,
          content,
          categoryId: finalCategoryId,
          authorId,
          tags: parsedTags,
          attachments: {
            create: files?.map(f => ({
              fileName: f.originalname,
              fileUrl: `/uploads/${f.filename}`
            })) || []
          }
        },
        include: {
          category: true,
          author: {
            select: { id: true, name: true, role: true, avatar: true }
          },
          attachments: true
        }
      });

      return res.status(201).json(article);
    } catch (error) {
      console.error('Error creating knowledge article:', error);
      return res.status(500).json({ error: 'Erro ao criar artigo' });
    }
  }

  // Atualizar artigo existente
  async updateArticle(req: AuthRequest, res: Response) {
    try {
      const id = String(req.params.id);
      const { title, content, categoryId, categoryName, tags, removedAttachmentIds } = req.body;
      const files = req.files as Express.Multer.File[];

      let finalCategoryId = categoryId;
      if (!finalCategoryId && categoryName) {
        const cat = await prisma.knowledgeCategory.upsert({
          where: { name: categoryName.trim() },
          update: {},
          create: { name: categoryName.trim() }
        });
        finalCategoryId = cat.id;
      }

      let parsedTags: string[] | undefined = undefined;
      if (tags !== undefined) {
        if (Array.isArray(tags)) {
          parsedTags = tags.map(t => String(t).trim()).filter(Boolean);
        } else if (typeof tags === 'string') {
          try {
            const parsed = JSON.parse(tags);
            if (Array.isArray(parsed)) parsedTags = parsed.map(t => String(t).trim()).filter(Boolean);
          } catch {
            parsedTags = tags.split(',').map(t => t.trim()).filter(Boolean);
          }
        }
      }

      // Remover anexos solicitados
      if (removedAttachmentIds) {
        let removedIds: string[] = [];
        if (Array.isArray(removedAttachmentIds)) {
          removedIds = removedAttachmentIds;
        } else if (typeof removedAttachmentIds === 'string') {
          try {
            removedIds = JSON.parse(removedAttachmentIds);
          } catch {
            removedIds = [removedAttachmentIds];
          }
        }

        if (removedIds.length > 0) {
          const attachmentsToDelete = await prisma.knowledgeAttachment.findMany({
            where: { id: { in: removedIds } }
          });

          for (const att of attachmentsToDelete) {
            try {
              const filePath = path.join(__dirname, '../../', att.fileUrl);
              if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
              }
            } catch (e) {
              console.error('Error unlinking attachment file:', e);
            }
          }

          await prisma.knowledgeAttachment.deleteMany({
            where: { id: { in: removedIds } }
          });
        }
      }

      // Adicionar novos anexos se houver
      if (files && files.length > 0) {
        await prisma.knowledgeAttachment.createMany({
          data: files.map(f => ({
            articleId: id,
            fileName: f.originalname,
            fileUrl: `/uploads/${f.filename}`
          }))
        });
      }

      const updateData: any = {};
      if (title) updateData.title = title;
      if (content) updateData.content = content;
      if (finalCategoryId) updateData.categoryId = finalCategoryId;
      if (parsedTags !== undefined) updateData.tags = parsedTags;

      const updatedArticle = await prisma.knowledgeArticle.update({
        where: { id },
        data: updateData,
        include: {
          category: true,
          author: {
            select: { id: true, name: true, role: true, avatar: true }
          },
          attachments: true
        }
      });

      return res.json(updatedArticle);
    } catch (error) {
      console.error('Error updating knowledge article:', error);
      return res.status(500).json({ error: 'Erro ao atualizar artigo' });
    }
  }

  // Excluir artigo
  async deleteArticle(req: AuthRequest, res: Response) {
    try {
      const id = String(req.params.id);

      const attachments = await prisma.knowledgeAttachment.findMany({
        where: { articleId: id }
      });

      for (const att of attachments) {
        try {
          const filePath = path.join(__dirname, '../../', att.fileUrl);
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
        } catch (e) {
          console.error('Error unlinking attachment file:', e);
        }
      }

      await prisma.knowledgeArticle.delete({
        where: { id }
      });

      return res.json({ message: 'Artigo excluído com sucesso' });
    } catch (error) {
      console.error('Error deleting knowledge article:', error);
      return res.status(500).json({ error: 'Erro ao excluir artigo' });
    }
  }

  // Listar categorias de artigos com contagem
  async listCategories(req: Request, res: Response) {
    try {
      const categories = await prisma.knowledgeCategory.findMany({
        orderBy: { name: 'asc' },
        include: {
          _count: {
            select: { articles: true }
          }
        }
      });
      return res.json(categories);
    } catch (error) {
      console.error('Error fetching categories:', error);
      return res.status(500).json({ error: 'Erro ao buscar categorias' });
    }
  }

  // Criar categoria de artigo
  async createCategory(req: AuthRequest, res: Response) {
    try {
      const { name } = req.body;
      if (!name || !name.trim()) {
        return res.status(400).json({ error: 'Nome da categoria é obrigatório' });
      }

      const category = await prisma.knowledgeCategory.upsert({
        where: { name: name.trim() },
        update: {},
        create: { name: name.trim() }
      });

      return res.status(201).json(category);
    } catch (error) {
      console.error('Error creating category:', error);
      return res.status(500).json({ error: 'Erro ao criar categoria' });
    }
  }

  // Upload de imagem inline para o corpo do artigo
  async uploadInlineImage(req: Request, res: Response) {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Nenhuma imagem enviada' });
      }

      const fileUrl = `/uploads/${req.file.filename}`;
      return res.json({ url: fileUrl, filename: req.file.originalname });
    } catch (error) {
      console.error('Error uploading inline image:', error);
      return res.status(500).json({ error: 'Erro ao fazer upload da imagem' });
    }
  }
}
