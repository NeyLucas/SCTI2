import React, { useState, useRef, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Search,
  BookOpen,
  Clock,
  Plus,
  Eye,
  Paperclip,
  Trash2,
  Edit,
  Download,
  Copy,
  Check,
  Tag,
  FileText,
  X,
  Filter,
  ChevronDown,
  ChevronUp,
  MoreVertical,
  Loader2,
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';
import { copyToClipboard } from '@/lib/clipboard';
import { DataTablePagination, usePagination } from '@/components/common/DataTablePagination';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useSettings } from '@/contexts/SettingsContext';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn, getAvatarUrl, getAvatarColor } from '@/lib/utils';
import {
  knowledgeService,
  KnowledgeArticle,
  KnowledgeAttachment,
} from '@/services/knowledgeService';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { FilterChips, type FilterDefinition } from '@/components/ui/filter-grid';
import { usePermissions } from '@/hooks/usePermissions';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { lazyNamed } from '@/lib/lazyNamed';
import { Suspense } from 'react';

const RichTextEditor = lazyNamed(
  () => import('@/components/knowledge/RichTextEditor'),
  'RichTextEditor'
);

interface ArticleReaderContentProps {
  content: string;
}

const ArticleReaderContent = React.memo(({ content }: ArticleReaderContentProps) => {
  const containerRef = useRef<HTMLDivElement>(null);

  const renderFormattedContent = (text: string) => {
    const lines = text.split('\n');
    return lines.map((line, index) => {
      if (line.startsWith('# ')) {
        return (
          <h1
            key={index}
            className="text-2xl font-bold text-foreground mt-4 mb-2 pb-1 border-b border-border"
          >
            {line.replace('# ', '')}
          </h1>
        );
      }
      if (line.startsWith('## ')) {
        return (
          <h2 key={index} className="text-xl font-semibold text-foreground mt-4 mb-2">
            {line.replace('## ', '')}
          </h2>
        );
      }
      if (line.startsWith('### ')) {
        return (
          <h3 key={index} className="text-lg font-semibold text-primary mt-3 mb-1">
            {line.replace('### ', '')}
          </h3>
        );
      }
      if (line.startsWith('- ') || line.startsWith('* ')) {
        return (
          <li
            key={index}
            className="ml-5 list-disc text-muted-foreground my-1 leading-relaxed"
          >
            {line.substring(2)}
          </li>
        );
      }
      const numMatch = line.match(/^(\d+)\.\s(.*)/);
      if (numMatch) {
        return (
          <li
            key={index}
            className="ml-5 list-decimal text-muted-foreground my-1 leading-relaxed font-medium"
          >
            <span className="text-foreground">{numMatch[2]}</span>
          </li>
        );
      }
      if (line.startsWith('`') && line.endsWith('`') && line.length > 2) {
        return (
          <div
            key={index}
            className="bg-[#f6f8fa] dark:bg-[#0f172a] text-slate-800 dark:text-slate-200 font-mono text-sm px-3 py-2 rounded-md my-2 border border-border"
          >
            {line.replace(/^`|`$/g, '')}
          </div>
        );
      }
      if (!line.trim()) {
        return <div key={index} className="h-3" />;
      }
      return (
        <p
          key={index}
          className="text-muted-foreground leading-relaxed my-1.5 text-sm md:text-base"
        >
          {line}
        </p>
      );
    });
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const setupCodeBlocks = () => {
      const preBlocks = container.querySelectorAll('pre');
      preBlocks.forEach((pre) => {
        if (pre.querySelector('.code-block-copy-btn')) return;
        pre.classList.add('relative', 'group');

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className =
          'code-block-copy-btn absolute top-3 right-3 z-10 p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 transition-colors cursor-pointer select-none';
        copyBtn.title = 'Copiar código';

        const copyIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`;
        const checkIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-emerald-600 dark:text-emerald-400"><path d="M20 6 9 17l-5-5"/></svg>`;

        copyBtn.innerHTML = copyIcon;

        copyBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const codeEl = pre.querySelector('code');
          const textToCopy = (codeEl ? codeEl.innerText : pre.innerText).trim();
          const ok = await copyToClipboard(textToCopy);
          if (ok) {
            copyBtn.innerHTML = checkIcon;
            setTimeout(() => {
              copyBtn.innerHTML = copyIcon;
            }, 2000);
          }
        });

        pre.appendChild(copyBtn);
      });
    };

    setupCodeBlocks();

    const observer = new MutationObserver(() => {
      setupCodeBlocks();
    });

    observer.observe(container, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
    };
  }, [content]);

  if (!content) return null;

  const isHtml = /<[a-z][\s\S]*>/i.test(content);

  if (isHtml) {
    return (
      <div
        ref={containerRef}
        className="knowledge-content text-foreground text-sm md:text-base leading-relaxed break-words"
        dangerouslySetInnerHTML={{ __html: content }}
      />
    );
  }

  return (
    <div ref={containerRef} className="knowledge-content">
      {renderFormattedContent(content)}
    </div>
  );
});

export function Knowledge() {
  const { uploadLimitMb } = useSettings();
  const { canCreate, canEdit, canDelete } = usePermissions('knowledge');
  const queryClient = useQueryClient();

  // Filter and Search States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  // Dialog States
  const [isFormDialogOpen, setIsFormDialogOpen] = useState(false);
  const [isReaderDialogOpen, setIsReaderDialogOpen] = useState(false);
  const [articleToRead, setArticleToRead] = useState<KnowledgeArticle | null>(null);
  const [articleToEdit, setArticleToEdit] = useState<KnowledgeArticle | null>(null);
  const [articleToDelete, setArticleToDelete] = useState<string | null>(null);

  // Form States
  const [formTitle, setFormTitle] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formCategoryId, setFormCategoryId] = useState('');
  const [isCreatingNewCategory, setIsCreatingNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  const [formTags, setFormTags] = useState<string[]>([]);
  const [currentTagInput, setCurrentTagInput] = useState('');
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [existingAttachments, setExistingAttachments] = useState<KnowledgeAttachment[]>([]);
  const [removedAttachmentIds, setRemovedAttachmentIds] = useState<string[]>([]);
  const [isAttachmentsOpen, setIsAttachmentsOpen] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [exportingArticleId, setExportingArticleId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch Articles
  const { data: articles = [], isLoading: isLoadingArticles } = useQuery({
    queryKey: ['knowledge-articles', searchQuery, selectedCategory, selectedTag],
    queryFn: () =>
      knowledgeService.getArticles({
        search: searchQuery || undefined,
        categoryId: selectedCategory !== 'ALL' ? selectedCategory : undefined,
        tag: selectedTag || undefined,
      }),
  });

  const {
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedArticles,
  } = usePagination(articles, 10);

  // Handle URL param for direct viewing
  useEffect(() => {
    const viewId = searchParams.get('view');
    if (viewId && articles.length > 0) {
      const article = articles.find((a) => a.id === viewId);
      if (article) {
        setArticleToRead(article);
        setIsReaderDialogOpen(true);
        searchParams.delete('view');
        setSearchParams(searchParams, { replace: true });
      }
    }
  }, [searchParams, articles, setSearchParams]);

  // Fetch Categories
  const { data: categories = [] } = useQuery({
    queryKey: ['knowledge-categories'],
    queryFn: () => knowledgeService.getCategories(),
  });

  // Mutations
  const createArticleMutation = useMutation({
    mutationFn: (formData: FormData) => knowledgeService.createArticle(formData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['knowledge-articles'] });
      queryClient.invalidateQueries({ queryKey: ['knowledge-categories'] });
      toast.success('Artigo publicado com sucesso!');
      closeFormDialog();
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || 'Erro ao publicar artigo');
    },
  });

  const updateArticleMutation = useMutation({
    mutationFn: ({ id, formData }: { id: string; formData: FormData }) =>
      knowledgeService.updateArticle(id, formData),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['knowledge-articles'] });
      queryClient.invalidateQueries({ queryKey: ['knowledge-categories'] });
      toast.success('Artigo atualizado com sucesso!');
      if (articleToRead && articleToRead.id === updated.id) {
        setArticleToRead(updated);
      }
      closeFormDialog();
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || 'Erro ao atualizar artigo');
    },
  });

  const deleteArticleMutation = useMutation({
    mutationFn: (id: string) => knowledgeService.deleteArticle(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['knowledge-articles'] });
      queryClient.invalidateQueries({ queryKey: ['knowledge-categories'] });
      toast.success('Artigo excluído com sucesso');
      setIsReaderDialogOpen(false);
      setArticleToRead(null);
      setArticleToDelete(null);
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || 'Erro ao excluir artigo');
    },
  });

  // Open Form for Create
  const handleOpenCreate = () => {
    setArticleToEdit(null);
    setFormTitle('');
    setFormContent('');
    setFormCategoryId(categories[0]?.id || '');
    setIsCreatingNewCategory(false);
    setNewCategoryName('');
    setFormTags([]);
    setCurrentTagInput('');
    setNewFiles([]);
    setExistingAttachments([]);
    setRemovedAttachmentIds([]);
    setIsAttachmentsOpen(false);
    setIsFormDialogOpen(true);
  };

  // Open Form for Edit
  const handleOpenEdit = (article: KnowledgeArticle) => {
    setArticleToEdit(article);
    setFormTitle(article.title);
    setFormContent(article.content);
    setFormCategoryId(article.categoryId);
    setIsCreatingNewCategory(false);
    setNewCategoryName('');
    setFormTags(article.tags || []);
    setCurrentTagInput('');
    setNewFiles([]);
    setExistingAttachments(article.attachments || []);
    setRemovedAttachmentIds([]);
    setIsAttachmentsOpen(!!(article.attachments && article.attachments.length > 0));
    setIsFormDialogOpen(true);
  };

  const closeFormDialog = () => {
    setIsFormDialogOpen(false);
    setArticleToEdit(null);
  };

  // Open Reader
  const handleOpenReader = async (article: KnowledgeArticle) => {
    setArticleToRead(article);
    setIsReaderDialogOpen(true);
    try {
      const fresh = await knowledgeService.getArticle(article.id);
      setArticleToRead(fresh);
      queryClient.invalidateQueries({ queryKey: ['knowledge-articles'] });
    } catch {
      // fallback to current article
    }
  };

  // Tag Handling
  const handleAddTag = () => {
    const trimmed = currentTagInput.trim().replace(/^#/, '');
    if (trimmed && !formTags.includes(trimmed)) {
      setFormTags([...formTags, trimmed]);
      setCurrentTagInput('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setFormTags(formTags.filter((t) => t !== tagToRemove));
  };

  // File Upload Handling
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selected = Array.from(e.target.files);
      const limitBytes = uploadLimitMb * 1024 * 1024;
      const validFiles = selected.filter((f) => f.size <= limitBytes);
      if (validFiles.length < selected.length) {
        toast.error(
          `Alguns arquivos excederam o limite máximo de ${uploadLimitMb}MB e foram ignorados.`
        );
      }
      setNewFiles((prev) => [...prev, ...validFiles]);
    }
  };

  const handleRemoveNewFile = (index: number) => {
    setNewFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleRemoveExistingAttachment = (attId: string) => {
    setExistingAttachments((prev) => prev.filter((a) => a.id !== attId));
    setRemovedAttachmentIds((prev) => [...prev, attId]);
  };

  // Submit Form
  const saveArticleAction = useAsyncAction(async () => {
    if (!formTitle.trim()) {
      toast.error('Informe o título do artigo');
      return;
    }

    if (!formContent.trim()) {
      toast.error('Informe o conteúdo do artigo');
      return;
    }

    const formData = new FormData();
    formData.append('title', formTitle.trim());
    formData.append('content', formContent.trim());
    formData.append('tags', JSON.stringify(formTags));

    if (isCreatingNewCategory && newCategoryName.trim()) {
      formData.append('categoryName', newCategoryName.trim());
    } else if (formCategoryId) {
      formData.append('categoryId', formCategoryId);
    }

    newFiles.forEach((file) => {
      formData.append('files', file);
    });

    try {
      if (articleToEdit) {
        if (removedAttachmentIds.length > 0) {
          formData.append('removedAttachmentIds', JSON.stringify(removedAttachmentIds));
        }
        await updateArticleMutation.mutateAsync({ id: articleToEdit.id, formData });
      } else {
        await createArticleMutation.mutateAsync(formData);
      }
    } catch {
      // Erro já tratado no onError da mutation
    }
  });

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    saveArticleAction.execute();
  };

  const htmlToPlainText = (html: string): string => {
    if (!html) return '';
    if (!/<[a-z][\s\S]*>/i.test(html)) return html;

    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;

    const blocks = tempDiv.querySelectorAll(
      'p, h1, h2, h3, h4, h5, h6, li, pre, blockquote, tr, hr'
    );
    blocks.forEach((el) => {
      el.insertAdjacentText('afterend', '\n');
    });

    return (tempDiv.textContent || tempDiv.innerText || '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  };

  const handleCopyContent = async () => {
    if (articleToRead) {
      const plainText = htmlToPlainText(articleToRead.content);
      const ok = await copyToClipboard(`${articleToRead.title}\n\n${plainText}`);
      if (ok) {
        setCopiedText(true);
        toast.success('Conteúdo copiado para a área de transferência!');
        setTimeout(() => setCopiedText(false), 2000);
      } else {
        toast.error('Erro ao copiar conteúdo.');
      }
    }
  };

  const handleExportPdf = async (article: KnowledgeArticle) => {
    if (exportingArticleId) return;
    setExportingArticleId(article.id);
    try {
      let fullArticle = article;
      try {
        fullArticle = await knowledgeService.getArticle(article.id);
      } catch {
        // fallback to cached article
      }
      const { exportKnowledgeArticlePdf } = await import('@/services/reportService');
      await exportKnowledgeArticlePdf(fullArticle);
      toast.success('Artigo exportado como PDF!');
    } catch (err) {
      console.error('Erro ao exportar artigo em PDF:', err);
      toast.error('Erro ao exportar o artigo como PDF.');
    } finally {
      setExportingArticleId(null);
    }
  };

  const totalArticlesCount = useMemo(() => {
    return categories.reduce((acc, cat) => acc + (cat._count?.articles || 0), 0);
  }, [categories]);

  const categoryFilters = useMemo<FilterDefinition<any>[]>(() => {
    return [
      { id: 'ALL', label: 'Todos', match: () => true },
      ...categories.map((c: any) => ({
        id: c.id,
        label: c.name,
        match: (a: any) => a.categoryId === c.id,
      })),
    ];
  }, [categories]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      ALL: totalArticlesCount || (Array.isArray(articles) ? articles.length : 0),
    };
    for (const c of categories) {
      counts[c.id] = c._count?.articles ?? (Array.isArray(articles)
        ? articles.filter((a: any) => a.categoryId === c.id).length
        : 0);
    }
    return counts;
  }, [categories, articles, totalArticlesCount]);

  const getArticleSnippet = (content?: string) => {
    if (!content) return '';
    return content
      .replace(/<img[^>]*>/gi, ' [Imagem] ')
      .replace(/<figure[^>]*>[\s\S]*?<\/figure>/gi, ' [Imagem] ')
      .replace(/<pre[^>]*>[\s\S]*?<\/pre>/gi, ' [Código] ')
      .replace(/<table[^>]*>[\s\S]*?<\/table>/gi, ' [Tabela] ')
      .replace(/<[^>]*>?/gm, ' ')
      .replace(/[#*`_]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  };

  const handleCardClick = (article: KnowledgeArticle, e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, [role="menuitem"], .no-row-click')) {
      return;
    }
    handleOpenReader(article);
  };

  const hasActiveFilters =
    Boolean(searchQuery) || selectedCategory !== 'ALL' || Boolean(selectedTag);

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-6xl mx-auto pb-12">
      {/* Top Header Padrão SCTI */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Base de Conhecimento
          </h1>
        </div>
        {canCreate && (
          <Button className="w-full sm:w-auto shrink-0 gap-2" onClick={handleOpenCreate}>
            <Plus className="w-4 h-4" />
            Novo Artigo
          </Button>
        )}
      </div>

      {/* Barra de Busca e Categorias Padrão SCTI */}
      <div className="flex flex-col gap-3 bg-card p-3 rounded-lg border">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Pesquisar por erro, software, procedimento, tags ou comando..."
            className="pl-9 w-full h-9 text-xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Lista dinâmica de categorias com FilterChips */}
        <div className="pt-1">
          <FilterChips
            filters={categoryFilters}
            active={selectedCategory}
            onSelect={(id) => setSelectedCategory(id)}
            counts={categoryCounts}
            total={totalArticlesCount || articles?.length || 0}
            label="Categorias de artigos"
            actions={
              <>
                {selectedTag && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Filter className="w-3 h-3" /> Tag:
                    </span>
                    <Badge variant="secondary" className="gap-1 pl-2 pr-1 py-0.5 text-xs">
                      #{selectedTag}
                      <button
                        type="button"
                        onClick={() => setSelectedTag(null)}
                        className="hover:bg-muted-foreground/20 rounded-full p-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </Badge>
                  </div>
                )}
                {hasActiveFilters && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('ALL');
                      setSelectedTag(null);
                    }}
                    className="h-7 text-xs text-muted-foreground hover:text-foreground"
                  >
                    Limpar filtros
                  </Button>
                )}
              </>
            }
          />
        </div>
      </div>

      {/* Grid de Blocos Padrão SCTI */}
      {isLoadingArticles ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="animate-pulse h-44 bg-card/60 rounded-lg border">
              <CardHeader className="space-y-2 p-4">
                <div className="h-4 w-24 bg-muted rounded"></div>
                <div className="h-5 w-3/4 bg-muted rounded"></div>
              </CardHeader>
              <CardContent className="space-y-2 p-4 pt-0">
                <div className="h-4 w-full bg-muted rounded"></div>
                <div className="h-4 w-1/2 bg-muted rounded"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : articles.length === 0 ? (
        <div className="py-16 text-center bg-card rounded-lg border border-dashed border-border flex flex-col items-center justify-center p-6">
          <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground mb-3">
            <BookOpen className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-foreground">
            Nenhum artigo encontrado
          </h3>
          <p className="text-muted-foreground text-xs max-w-sm mt-1">
            {hasActiveFilters
              ? 'Tente ajustar os filtros ou os termos da sua pesquisa.'
              : 'Comece criando o primeiro procedimento ou documentação técnica.'}
          </p>
          {hasActiveFilters ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('ALL');
                setSelectedTag(null);
              }}
              className="mt-4 text-xs"
            >
              Limpar filtros
            </Button>
          ) : canCreate ? (
            <Button size="sm" onClick={handleOpenCreate} className="mt-4 text-xs gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              Criar Primeiro Artigo
            </Button>
          ) : null}
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            <AnimatePresence mode="popLayout" initial={false}>
              {paginatedArticles.map((article) => (
                <motion.div
                  key={article.id}
                  layout="position"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ type: "spring", stiffness: 350, damping: 30 }}
                  className="min-w-0"
                >
              <Card
                key={article.id}
              onClick={(e) => handleCardClick(article, e)}
              className="group relative rounded-lg border bg-card hover:border-primary/40 transition-colors duration-200 cursor-pointer flex flex-col justify-between overflow-hidden"
            >
              <CardHeader className="p-4 pb-2 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="secondary" className="text-[11px] font-normal px-2 py-0.5">
                    {article.category?.name || 'Procedimento'}
                  </Badge>

                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1" title="Visualizações">
                      <Eye className="w-3.5 h-3.5" />
                      {article.views || 0}
                    </span>
                    {article.attachments && article.attachments.length > 0 && (
                      <span
                        className="flex items-center gap-1 text-primary"
                        title={`${article.attachments.length} anexo(s)`}
                      >
                        <Paperclip className="w-3.5 h-3.5" />
                        {article.attachments.length}
                      </span>
                    )}

                    <div className="no-row-click">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-foreground"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44">
                          <DropdownMenuLabel>Ações</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => handleOpenReader(article)}>
                            <Eye className="w-4 h-4 mr-2" />
                            Ler Artigo
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleExportPdf(article)}
                            disabled={exportingArticleId === article.id}
                          >
                            <Download className="w-4 h-4 mr-2" />
                            Exportar PDF
                          </DropdownMenuItem>
                          {canEdit && (
                            <DropdownMenuItem onClick={() => handleOpenEdit(article)}>
                              <Edit className="w-4 h-4 mr-2" />
                              Editar
                            </DropdownMenuItem>
                          )}
                          {canDelete && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="text-destructive focus:text-destructive"
                                onClick={() => setArticleToDelete(article.id)}
                              >
                                <Trash2 className="w-4 h-4 mr-2" />
                                Excluir
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-md bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0 mt-0.5">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <CardTitle className="text-base font-semibold group-hover:text-primary transition-colors line-clamp-2 leading-snug">
                    {article.title}
                  </CardTitle>
                </div>
              </CardHeader>

              <CardContent className="p-4 pt-1 space-y-3">
                <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed min-h-[2rem]">
                  {getArticleSnippet(article.content)}
                </p>

                {article.tags && article.tags.length > 0 && (
                  <div className="flex gap-1.5 flex-wrap no-row-click">
                    {article.tags.map((tag) => (
                      <Badge
                        key={tag}
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTag(tag === selectedTag ? null : tag);
                        }}
                        className={cn(
                          'text-[10px] font-normal px-1.5 py-0 transition-colors',
                          selectedTag === tag
                            ? 'bg-primary text-primary-foreground border-primary'
                            : 'bg-muted/50 text-muted-foreground hover:bg-muted'
                        )}
                      >
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between text-xs text-muted-foreground pt-2.5 border-t border-border/50">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Avatar className="w-4 h-4 shrink-0">
                      <AvatarImage
                        src={getAvatarUrl(article.author?.avatar)}
                        className="object-cover"
                      />
                      <AvatarFallback
                        className={`${getAvatarColor(
                          article.author?.name || ''
                        )} text-white text-[8px]`}
                      >
                        {article.author?.name?.charAt(0).toUpperCase() || 'U'}
                      </AvatarFallback>
                    </Avatar>
                    <span className="truncate text-[11px]">
                      Por{' '}
                      <strong className="text-foreground/80 font-medium">
                        {article.author?.name || 'TI'}
                      </strong>
                    </span>
                  </div>
                  <span className="flex items-center gap-1 shrink-0 text-[11px]">
                    <Clock className="w-3 h-3" />
                    {format(parseISO(article.createdAt), 'dd/MM/yyyy', { locale: ptBR })}
                  </span>
                </div>
              </CardContent>
            </Card>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

        <DataTablePagination
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          totalItems={totalItems}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          itemLabel="artigos"
          className="rounded-lg border bg-card"
        />
      </>
      )}

      {/* Reader Modal (Dialog) Padrão SCTI */}
      <Dialog open={isReaderDialogOpen} onOpenChange={setIsReaderDialogOpen}>
        <DialogContent className="max-w-4xl w-[94vw] max-h-[90vh] flex flex-col p-0 overflow-hidden rounded-xl bg-card border shadow-2xl">
          {articleToRead && (
            <>
              {/* Reader Header */}
              <div className="px-6 pt-5 pb-4 pr-14 border-b border-border bg-muted/20">
                <div className="flex items-center justify-between gap-3 mb-2">
                  <Badge variant="secondary" className="text-xs font-medium">
                    {articleToRead.category?.name || 'Geral'}
                  </Badge>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5" />
                      {articleToRead.views || 1} visualizações
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      {format(parseISO(articleToRead.createdAt), "dd 'de' MMMM, yyyy", {
                        locale: ptBR,
                      })}
                    </span>
                  </div>
                </div>
                <h1 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight mt-1">
                  {articleToRead.title}
                </h1>
                <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                  <Avatar className="w-5 h-5 shrink-0">
                    <AvatarImage
                      src={getAvatarUrl(articleToRead.author?.avatar)}
                      className="object-cover"
                    />
                    <AvatarFallback
                      className={`${getAvatarColor(
                        articleToRead.author?.name || ''
                      )} text-white text-[9px]`}
                    >
                      {articleToRead.author?.name?.charAt(0).toUpperCase() || 'U'}
                    </AvatarFallback>
                  </Avatar>
                  <span>
                    Criado por{' '}
                    <strong className="text-foreground">
                      {articleToRead.author?.name || 'TI'}
                    </strong>
                  </span>
                </div>
              </div>

              {/* Reader Body */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                <ArticleReaderContent content={articleToRead.content || ''} />

                {/* Attachments Section */}
                {articleToRead.attachments && articleToRead.attachments.length > 0 && (
                  <div className="pt-6 border-t border-border space-y-3">
                    <h4 className="text-xs font-medium text-muted-foreground flex items-center gap-2">
                      <Paperclip className="w-3.5 h-3.5 text-primary" />
                      Anexos
                    </h4>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {articleToRead.attachments.map((att) => (
                        <div
                          key={att.id}
                          className="flex items-center justify-between p-2.5 rounded-md bg-muted/30 border border-border hover:bg-muted/60 transition-colors"
                        >
                          <div className="flex items-center gap-2.5 overflow-hidden">
                            <div className="w-8 h-8 rounded-md bg-primary/10 flex items-center justify-center text-primary shrink-0">
                              <FileText className="w-4 h-4" />
                            </div>
                            <span
                              className="text-xs font-medium text-foreground truncate"
                              title={att.fileName}
                            >
                              {att.fileName}
                            </span>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs gap-1.5 shrink-0"
                            asChild
                          >
                            <a
                              href={`${att.fileUrl}?download=true&filename=${encodeURIComponent(
                                att.fileName
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <Download className="w-4 h-4" />
                            </a>
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Tags in Reader */}
                {articleToRead.tags && articleToRead.tags.length > 0 && (
                  <div className="pt-4 border-t border-border flex items-center gap-2 flex-wrap">
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Tag className="w-3 h-3" /> Tags:
                    </span>
                    {articleToRead.tags.map((tag) => (
                      <Badge key={tag} variant="secondary" className="text-[11px]">
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              {/* Reader Footer Actions */}
              <div className="px-6 py-3 border-t border-border bg-muted/20 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleCopyContent}
                    className="gap-1.5"
                  >
                    {copiedText ? (
                      <Check className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                    {copiedText ? 'Copiado!' : 'Copiar Texto'}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleExportPdf(articleToRead)}
                    disabled={exportingArticleId === articleToRead.id}
                    className="gap-1.5"
                  >
                    {exportingArticleId === articleToRead.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    Exportar PDF
                  </Button>
                </div>

                <div className="flex items-center gap-2">
                  {canEdit && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setIsReaderDialogOpen(false);
                        handleOpenEdit(articleToRead);
                      }}
                      className="gap-1.5"
                    >
                      <Edit className="w-4 h-4" />
                      Editar
                    </Button>
                  )}
                  {canDelete && (
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => setArticleToDelete(articleToRead.id)}
                      className="gap-1.5"
                    >
                      <Trash2 className="w-4 h-4" />
                      Excluir
                    </Button>
                  )}
                  <Button size="sm" onClick={() => setIsReaderDialogOpen(false)}>
                    Fechar
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Create / Edit Article Dialog (Full Workspace Modal) Padrão SCTI */}
      <Dialog
        open={isFormDialogOpen}
        onOpenChange={(open) => {
          if ((saveArticleAction.isLoading || createArticleMutation.isPending || updateArticleMutation.isPending) && !open) return;
          setIsFormDialogOpen(open);
        }}
      >
        <DialogContent
          hideCloseButton
          className="max-w-[96vw] w-[96vw] h-[94vh] max-h-[94vh] flex flex-col p-0 overflow-hidden rounded-xl bg-card border-border shadow-2xl"
        >
          <form onSubmit={handleSubmitForm} className="flex flex-col h-full overflow-hidden">
            {/* Top Header / Action Bar */}
            <div className="p-4 px-6 border-b border-border bg-muted/20 flex flex-wrap items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3 flex-1 min-w-[280px]">
                <div className="w-9 h-9 rounded-md bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <Input
                    id="article-title"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="Título do Procedimento / Artigo Técnico..."
                    className="text-base font-semibold bg-background h-9"
                    required
                    autoFocus
                  />
                </div>
              </div>

              {/* Controls (Category, Tags, Actions) */}
              <div className="flex items-center gap-2.5 flex-wrap">
                {isCreatingNewCategory ? (
                  <div className="flex items-center gap-1.5">
                    <Input
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="Nova Categoria..."
                      className="h-9 text-xs w-40"
                      autoFocus
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsCreatingNewCategory(false)}
                      className="h-9 px-2 text-xs"
                    >
                      Cancelar
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1">
                    <Select value={formCategoryId} onValueChange={setFormCategoryId}>
                      <SelectTrigger className="h-9 text-xs w-44 bg-background">
                        <SelectValue placeholder="Categoria..." />
                      </SelectTrigger>
                      <SelectContent className="text-xs">
                        {categories.map((cat) => (
                          <SelectItem key={cat.id} value={cat.id}>
                            {cat.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {canCreate && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setIsCreatingNewCategory(true)}
                        className="h-9 px-2.5 text-xs"
                        title="Criar Nova Categoria"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                )}

                {/* Tag input inline */}
                <div className="flex items-center gap-1 bg-background px-2 h-9 rounded-md border border-border">
                  <Tag className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                  <input
                    type="text"
                    value={currentTagInput}
                    onChange={(e) => setCurrentTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddTag();
                      }
                    }}
                    placeholder="+ Tag"
                    className="h-7 text-xs bg-transparent border-none outline-none w-24 px-1 text-foreground placeholder:text-muted-foreground"
                  />
                </div>

                <div className="w-px h-6 bg-border mx-1" />

                {/* Action Buttons */}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={closeFormDialog}
                  disabled={saveArticleAction.isLoading || createArticleMutation.isPending || updateArticleMutation.isPending}
                  className="h-9"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  loading={saveArticleAction.isLoading || createArticleMutation.isPending || updateArticleMutation.isPending}
                  loadingText="Salvando..."
                  className="h-9 gap-2"
                >
                  <Check className="w-4 h-4" />
                  {articleToEdit ? 'Salvar' : 'Publicar'}
                </Button>
              </div>
            </div>

            {/* Tags list row if tags present */}
            {formTags.length > 0 && (
              <div className="px-6 py-2 bg-muted/20 border-b border-border/60 flex items-center gap-1.5 flex-wrap shrink-0">
                <span className="text-[11px] font-semibold text-muted-foreground mr-1">
                  Tags:
                </span>
                {formTags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="gap-1 text-xs py-0.5">
                    #{tag}
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      className="hover:text-destructive"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}

            {/* Middle Area: Rich Text Editor Workspace */}
            <div className="flex-1 p-4 md:p-6 overflow-hidden flex flex-col min-h-0 bg-background/40">
              <Suspense
                fallback={
                  <div className="h-[480px] rounded-2xl bg-card border border-border animate-pulse flex items-center justify-center text-muted-foreground text-sm">
                    Carregando editor...
                  </div>
                }
              >
                <RichTextEditor
                  content={formContent}
                  onChange={setFormContent}
                  placeholder="Comece a redigir o procedimento técnico detalhado..."
                />
              </Suspense>
            </div>

            {/* Bottom Collapsible Bar: Anexos e Documentos seguindo Regra 2 do DECISOES.md */}
            <div className="border-t border-border bg-card/60 shrink-0">
              <div
                onClick={() => setIsAttachmentsOpen(!isAttachmentsOpen)}
                className="px-6 py-2.5 flex items-center justify-between cursor-pointer hover:bg-muted/40 transition-colors select-none"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <Paperclip className="w-4 h-4 text-primary" />
                  <span>
                    Anexos ({existingAttachments.length + newFiles.length})
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  {isAttachmentsOpen ? (
                    <ChevronDown className="w-4 h-4" />
                  ) : (
                    <ChevronUp className="w-4 h-4" />
                  )}
                </div>
              </div>

              {isAttachmentsOpen && (
                <div className="p-4 px-6 border-t border-border/60 bg-background/50 space-y-3 max-h-48 overflow-y-auto">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    multiple
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full justify-center gap-2"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Paperclip className="w-4 h-4" />
                    Selecionar arquivos
                  </Button>

                  <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                    {existingAttachments.map((att) => (
                      <div
                        key={att.id}
                        className="w-full bg-muted/30 border rounded-md p-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-3.5 h-3.5 text-primary shrink-0" />
                          <span className="truncate font-medium" title={att.fileName}>
                            {att.fileName}
                          </span>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveExistingAttachment(att.id)}
                          className="h-6 w-6 text-destructive hover:text-destructive hover:bg-destructive/10 shrink-0"
                          title="Remover anexo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    ))}
                    {newFiles.map((file, idx) => (
                      <div
                        key={idx}
                        className="w-full bg-muted/30 border rounded-md p-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-3.5 h-3.5 text-primary shrink-0" />
                          <span className="truncate font-medium" title={file.name}>
                            {file.name}
                          </span>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveNewFile(idx)}
                          className="h-6 w-6 text-destructive hover:text-destructive hover:bg-destructive/10 shrink-0"
                          title="Remover arquivo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <ConfirmDialog
        open={!!articleToDelete}
        onOpenChange={(open) => !open && setArticleToDelete(null)}
        onConfirm={async () => {
          if (articleToDelete) {
            await deleteArticleMutation.mutateAsync(articleToDelete);
          }
        }}
        loadingText="Excluindo..."
        title="Excluir Artigo da Base de Conhecimento"
        description="Tem certeza que deseja excluir este artigo e todos os seus anexos permanentemente? Esta ação não pode ser desfeita."
        confirmText="Sim, Excluir"
        cancelText="Cancelar"
        variant="destructive"
      />
    </div>
  );
}
