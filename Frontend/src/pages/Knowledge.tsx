import React, { useState, useRef, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  Search, BookOpen, Clock, Plus, Eye, Paperclip, 
  Trash2, Edit3, Download, Copy, Check, Tag, 
  FileText, X, UploadCloud, FolderPlus, Share2, Sparkles, Filter
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useAuth } from "@/store/useAuth";
import { 
  knowledgeService, 
  KnowledgeArticle, 
  KnowledgeCategory, 
  KnowledgeAttachment 
} from "@/services/knowledgeService";

export function Knowledge() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Filter and Search States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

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
  const [copiedText, setCopiedText] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch Articles
  const { data: articles = [], isLoading: isLoadingArticles } = useQuery({
    queryKey: ['knowledge-articles', searchQuery, selectedCategory, selectedTag],
    queryFn: () => knowledgeService.getArticles({
      search: searchQuery || undefined,
      categoryId: selectedCategory !== 'ALL' ? selectedCategory : undefined,
      tag: selectedTag || undefined
    })
  });

  // Fetch Categories
  const { data: categories = [] } = useQuery({
    queryKey: ['knowledge-categories'],
    queryFn: () => knowledgeService.getCategories()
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
    }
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
    }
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
    }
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
      // Increments view count in backend and returns fresh article data
      const fresh = await knowledgeService.getArticle(article.id);
      setArticleToRead(fresh);
      queryClient.invalidateQueries({ queryKey: ['knowledge-articles'] });
    } catch {
      // fallback to current article if detail fetch fails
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
    setFormTags(formTags.filter(t => t !== tagToRemove));
  };

  // File Upload Handling
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selected = Array.from(e.target.files);
      setNewFiles(prev => [...prev, ...selected]);
    }
  };

  const handleRemoveNewFile = (index: number) => {
    setNewFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleRemoveExistingAttachment = (attId: string) => {
    setExistingAttachments(prev => prev.filter(a => a.id !== attId));
    setRemovedAttachmentIds(prev => [...prev, attId]);
  };

  // Submit Form
  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();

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

    // Attachments
    newFiles.forEach(file => {
      formData.append('files', file);
    });

    if (articleToEdit) {
      if (removedAttachmentIds.length > 0) {
        formData.append('removedAttachmentIds', JSON.stringify(removedAttachmentIds));
      }
      updateArticleMutation.mutate({ id: articleToEdit.id, formData });
    } else {
      createArticleMutation.mutate(formData);
    }
  };

  // Copy Content Helper
  const handleCopyContent = () => {
    if (articleToRead) {
      navigator.clipboard.writeText(`${articleToRead.title}\n\n${articleToRead.content}`);
      setCopiedText(true);
      toast.success('Conteúdo copiado para a área de transferência!');
      setTimeout(() => setCopiedText(false), 2000);
    }
  };

  // Total articles count calculation
  const totalArticlesCount = useMemo(() => {
    return categories.reduce((acc, cat) => acc + (cat._count?.articles || 0), 0);
  }, [categories]);

  // Formatted text renderer with simple formatting (markdown-like)
  const renderFormattedContent = (content: string) => {
    const lines = content.split('\n');
    return lines.map((line, index) => {
      // Heading 1
      if (line.startsWith('# ')) {
        return <h1 key={index} className="text-2xl font-bold text-foreground mt-4 mb-2 pb-1 border-b border-border">{line.replace('# ', '')}</h1>;
      }
      // Heading 2
      if (line.startsWith('## ')) {
        return <h2 key={index} className="text-xl font-semibold text-foreground mt-4 mb-2">{line.replace('## ', '')}</h2>;
      }
      // Heading 3
      if (line.startsWith('### ')) {
        return <h3 key={index} className="text-lg font-semibold text-primary mt-3 mb-1">{line.replace('### ', '')}</h3>;
      }
      // Bullet list
      if (line.startsWith('- ') || line.startsWith('* ')) {
        return (
          <li key={index} className="ml-5 list-disc text-muted-foreground my-1 leading-relaxed">
            {line.substring(2)}
          </li>
        );
      }
      // Numbered list
      const numMatch = line.match(/^(\d+)\.\s(.*)/);
      if (numMatch) {
        return (
          <li key={index} className="ml-5 list-decimal text-muted-foreground my-1 leading-relaxed font-medium">
            <span className="text-foreground">{numMatch[2]}</span>
          </li>
        );
      }
      // Code block or mono
      if (line.startsWith('`') && line.endsWith('`') && line.length > 2) {
        return (
          <div key={index} className="bg-muted/70 text-foreground font-mono text-sm px-3 py-2 rounded-lg my-2 border border-border">
            {line.replace(/^`|`$/g, '')}
          </div>
        );
      }
      // Empty line
      if (!line.trim()) {
        return <div key={index} className="h-3" />;
      }
      // Standard paragraph
      return (
        <p key={index} className="text-muted-foreground leading-relaxed my-1.5 text-sm md:text-base">
          {line}
        </p>
      );
    });
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Top Banner & Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-gradient-to-r from-card via-card/80 to-primary/5 p-6 rounded-3xl border border-border shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
              <BookOpen className="w-5 h-5" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Base de Conhecimento</h1>
          </div>
          <p className="text-muted-foreground mt-2 text-sm sm:text-base">
            Documentação técnica, manuais de sistemas, procedimentos operacionais padrão (SOP) e soluções.
          </p>
        </div>
        <Button onClick={handleOpenCreate} className="shrink-0 shadow-md hover:shadow-primary/20">
          <Plus className="w-4 h-4 mr-2" />
          Novo Artigo
        </Button>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-3xl mx-auto w-full">
        <Search className="absolute left-4 top-3.5 h-5 w-5 text-muted-foreground" />
        <Input 
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Pesquisar por erro, software, procedimento, tags ou comando..." 
          className="pl-12 pr-10 bg-card h-12 text-base rounded-2xl shadow-sm border-border w-full focus-visible:ring-primary" 
        />
        {searchQuery && (
          <button 
            onClick={() => setSearchQuery('')}
            className="absolute right-3.5 top-3.5 text-muted-foreground hover:text-foreground p-0.5 rounded-full"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Category Pills & Tag Indicator */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          <Badge 
            variant={selectedCategory === 'ALL' ? 'default' : 'outline'}
            onClick={() => setSelectedCategory('ALL')}
            className={`px-4 py-2 text-sm font-medium rounded-full cursor-pointer transition-all shrink-0 ${
              selectedCategory === 'ALL' 
                ? 'shadow-sm' 
                : 'hover:bg-muted text-muted-foreground border-border'
            }`}
          >
            Todos ({totalArticlesCount || articles.length})
          </Badge>
          {categories.map((cat) => (
            <Badge 
              key={cat.id}
              variant={selectedCategory === cat.id ? 'default' : 'outline'}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-4 py-2 text-sm font-medium rounded-full cursor-pointer transition-all shrink-0 ${
                selectedCategory === cat.id 
                  ? 'shadow-sm' 
                  : 'hover:bg-muted text-muted-foreground border-border'
              }`}
            >
              {cat.name} {cat._count?.articles !== undefined ? `(${cat._count.articles})` : ''}
            </Badge>
          ))}
        </div>

        {/* Active Tag Filter Indicator */}
        {selectedTag && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <Filter className="w-3.5 h-3.5" /> Filtrando por tag:
            </span>
            <Badge variant="secondary" className="gap-1.5 pl-2.5 pr-1.5 py-1 text-xs">
              #{selectedTag}
              <button 
                onClick={() => setSelectedTag(null)} 
                className="hover:bg-muted-foreground/20 rounded-full p-0.5"
              >
                <X className="w-3 h-3" />
              </button>
            </Badge>
          </div>
        )}
      </div>

      {/* Articles Grid */}
      {isLoadingArticles ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map(i => (
            <Card key={i} className="animate-pulse h-48 bg-card/60">
              <CardHeader className="space-y-2">
                <div className="h-4 w-24 bg-muted rounded"></div>
                <div className="h-6 w-3/4 bg-muted rounded"></div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="h-4 w-full bg-muted rounded"></div>
                <div className="h-4 w-1/2 bg-muted rounded"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : articles.length === 0 ? (
        <div className="text-center py-16 px-4 bg-card/40 rounded-3xl border border-dashed border-border">
          <BookOpen className="w-12 h-12 mx-auto text-muted-foreground/50 mb-3" />
          <h3 className="text-lg font-semibold text-foreground">Nenhum artigo encontrado</h3>
          <p className="text-muted-foreground text-sm max-w-md mx-auto mt-1">
            {searchQuery || selectedCategory !== 'ALL' || selectedTag
              ? 'Tente ajustar os filtros ou os termos da sua pesquisa.'
              : 'Comece criando o primeiro procedimento ou documentação técnica.'}
          </p>
          {(searchQuery || selectedCategory !== 'ALL' || selectedTag) ? (
            <Button 
              variant="outline" 
              onClick={() => { setSearchQuery(''); setSelectedCategory('ALL'); setSelectedTag(null); }}
              className="mt-4"
            >
              Limpar Filtros
            </Button>
          ) : (
            <Button onClick={handleOpenCreate} className="mt-4">
              <Plus className="w-4 h-4 mr-2" />
              Criar Primeiro Artigo
            </Button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {articles.map((article) => (
            <Card 
              key={article.id} 
              onClick={() => handleOpenReader(article)}
              className="hover:shadow-lg hover:border-primary/40 transition-all cursor-pointer group flex flex-col justify-between overflow-hidden relative"
            >
              <div className="absolute top-0 left-0 right-0 h-1 bg-transparent group-hover:bg-primary transition-colors" />
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <Badge variant="outline" className="text-[11px] font-semibold text-primary bg-primary/5 border-primary/20">
                    {article.category?.name || 'Procedimento'}
                  </Badge>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1" title="Visualizações">
                      <Eye className="w-3.5 h-3.5" />
                      {article.views || 0}
                    </span>
                    {article.attachments && article.attachments.length > 0 && (
                      <span className="flex items-center gap-1 text-primary" title={`${article.attachments.length} anexo(s)`}>
                        <Paperclip className="w-3.5 h-3.5" />
                        {article.attachments.length}
                      </span>
                    )}
                  </div>
                </div>
                <CardTitle className="text-lg group-hover:text-primary transition-colors flex items-start gap-2.5">
                  <BookOpen className="w-5 h-5 shrink-0 mt-0.5 text-muted-foreground group-hover:text-primary transition-colors" />
                  <span className="line-clamp-2">{article.title}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                  {article.content.replace(/[#*`_]/g, '')}
                </p>

                <div className="flex items-center justify-between text-xs text-muted-foreground pt-2 border-t border-border/50">
                  <span>Por <strong className="text-foreground/80 font-medium">{article.author?.name || 'TI'}</strong></span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {format(parseISO(article.createdAt), "dd MMM, yyyy", { locale: ptBR })}
                  </span>
                </div>

                {article.tags && article.tags.length > 0 && (
                  <div className="flex gap-1.5 flex-wrap pt-1">
                    {article.tags.map(tag => (
                      <Badge 
                        key={tag} 
                        variant="secondary" 
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTag(tag === selectedTag ? null : tag);
                        }}
                        className={`text-[10px] font-medium transition-colors ${
                          selectedTag === tag 
                            ? 'bg-primary text-primary-foreground' 
                            : 'bg-muted/80 text-muted-foreground hover:bg-muted'
                        }`}
                      >
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Reader Modal (Dialog) */}
      <Dialog open={isReaderDialogOpen} onOpenChange={setIsReaderDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
          {articleToRead && (
            <>
              {/* Reader Header */}
              <div className="p-6 pb-4 border-b border-border bg-card/50">
                <div className="flex items-center justify-between gap-3 mb-2">
                  <Badge variant="outline" className="text-xs font-semibold text-primary bg-primary/10 border-primary/30">
                    {articleToRead.category?.name || 'Geral'}
                  </Badge>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <Eye className="w-4 h-4" />
                      {articleToRead.views || 1} visualizações
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-4 h-4" />
                      {format(parseISO(articleToRead.createdAt), "dd 'de' MMMM, yyyy", { locale: ptBR })}
                    </span>
                  </div>
                </div>
                <h1 className="text-2xl font-bold text-foreground tracking-tight mt-2">
                  {articleToRead.title}
                </h1>
                <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                  <span>Criado por <strong className="text-foreground">{articleToRead.author?.name || 'TI'}</strong></span>
                </div>
              </div>

              {/* Reader Body */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* Article Content */}
                <div className="prose prose-neutral dark:prose-invert max-w-none">
                  {renderFormattedContent(articleToRead.content)}
                </div>

                {/* Attachments Section */}
                {articleToRead.attachments && articleToRead.attachments.length > 0 && (
                  <div className="pt-6 border-t border-border space-y-3">
                    <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                      <Paperclip className="w-4 h-4 text-primary" />
                      Arquivos e Documentos Anexos ({articleToRead.attachments.length})
                    </h4>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {articleToRead.attachments.map((att) => (
                        <div 
                          key={att.id} 
                          className="flex items-center justify-between p-3 rounded-xl bg-muted/40 border border-border hover:bg-muted/80 transition-colors"
                        >
                          <div className="flex items-center gap-2.5 overflow-hidden">
                            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0">
                              <FileText className="w-4 h-4" />
                            </div>
                            <span className="text-xs font-medium text-foreground truncate" title={att.fileName}>
                              {att.fileName}
                            </span>
                          </div>
                          <a 
                            href={`${att.fileUrl}?download=true&filename=${encodeURIComponent(att.fileName)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-lg hover:bg-background text-muted-foreground hover:text-primary transition-colors shrink-0"
                            title="Baixar arquivo"
                          >
                            <Download className="w-4 h-4" />
                          </a>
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
                    {articleToRead.tags.map(tag => (
                      <Badge key={tag} variant="secondary" className="text-[11px]">
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              {/* Reader Footer Actions */}
              <div className="p-4 border-t border-border bg-card/50 flex items-center justify-between gap-2">
                <Button variant="outline" size="sm" onClick={handleCopyContent} className="gap-1.5">
                  {copiedText ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                  {copiedText ? 'Copiado!' : 'Copiar Texto'}
                </Button>
                
                <div className="flex items-center gap-2">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => {
                      setIsReaderDialogOpen(false);
                      handleOpenEdit(articleToRead);
                    }}
                    className="gap-1.5"
                  >
                    <Edit3 className="w-4 h-4" />
                    Editar
                  </Button>
                  <Button 
                    variant="destructive" 
                    size="sm" 
                    onClick={() => setArticleToDelete(articleToRead.id)}
                    className="gap-1.5"
                  >
                    <Trash2 className="w-4 h-4" />
                    Excluir
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Create / Edit Article Dialog */}
      <Dialog open={isFormDialogOpen} onOpenChange={setIsFormDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
          <DialogHeader className="p-6 pb-4 border-b border-border">
            <DialogTitle className="flex items-center gap-2 text-xl font-bold">
              <Sparkles className="w-5 h-5 text-primary" />
              {articleToEdit ? 'Editar Artigo' : 'Novo Artigo de Conhecimento'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmitForm} className="flex flex-col flex-1 overflow-hidden">
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Title */}
              <div className="space-y-1.5">
                <Label htmlFor="article-title" className="text-sm font-semibold">Título do Procedimento / Artigo *</Label>
                <Input 
                  id="article-title"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Ex: Configuração de VPN Fortinet no Windows 11"
                  className="bg-card"
                  required
                />
              </div>

              {/* Category */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-semibold">Categoria *</Label>
                  <Button 
                    type="button" 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => setIsCreatingNewCategory(!isCreatingNewCategory)}
                    className="h-7 text-xs text-primary hover:text-primary"
                  >
                    {isCreatingNewCategory ? 'Selecionar existente' : '+ Nova categoria'}
                  </Button>
                </div>

                {isCreatingNewCategory ? (
                  <Input 
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="Digite o nome da nova categoria (ex: Telefonia IP)"
                    className="bg-card"
                    autoFocus
                  />
                ) : (
                  <Select value={formCategoryId} onValueChange={setFormCategoryId}>
                    <SelectTrigger className="bg-card">
                      <SelectValue placeholder="Selecione uma categoria..." />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((cat) => (
                        <SelectItem key={cat.id} value={cat.id}>
                          {cat.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              {/* Tags Input */}
              <div className="space-y-1.5">
                <Label className="text-sm font-semibold">Tags / Palavras-chave</Label>
                <div className="flex gap-2">
                  <Input 
                    value={currentTagInput}
                    onChange={(e) => setCurrentTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddTag();
                      }
                    }}
                    placeholder="Digite uma tag e pressione Adicionar ou Enter..."
                    className="bg-card text-sm"
                  />
                  <Button type="button" variant="secondary" onClick={handleAddTag} className="shrink-0">
                    Adicionar
                  </Button>
                </div>
                {formTags.length > 0 && (
                  <div className="flex gap-1.5 flex-wrap mt-2">
                    {formTags.map(tag => (
                      <Badge key={tag} variant="secondary" className="gap-1 text-xs">
                        #{tag}
                        <button type="button" onClick={() => handleRemoveTag(tag)} className="hover:text-destructive">
                          <X className="w-3 h-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              {/* Content Textarea */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="article-content" className="text-sm font-semibold">Conteúdo e Passo a Passo *</Label>
                  <span className="text-[11px] text-muted-foreground">Suporta títulos com #, listas com - ou números</span>
                </div>
                <Textarea 
                  id="article-content"
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  placeholder={`Descreva o procedimento detalhadamente...\n\n# 1. Objetivo\nExplicar como resolver o problema...\n\n## 2. Passo a Passo\n1. Abrir o terminal\n2. Executar o comando\n3. Validar o acesso`}
                  className="bg-card min-h-[220px] font-sans text-sm leading-relaxed"
                  required
                />
              </div>

              {/* Attachments */}
              <div className="space-y-2">
                <Label className="text-sm font-semibold">Anexos e Documentos (PDF, imagens, scripts, etc.)</Label>
                
                {/* Hidden File Input */}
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
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full border-dashed h-20 flex flex-col items-center justify-center gap-1.5 hover:bg-muted/50"
                >
                  <UploadCloud className="w-5 h-5 text-primary" />
                  <span className="text-xs font-medium">Clique para selecionar arquivos para anexar</span>
                </Button>

                {/* Existing Attachments in Edit mode */}
                {existingAttachments.length > 0 && (
                  <div className="space-y-1.5 mt-2">
                    <p className="text-xs font-medium text-muted-foreground">Anexos atuais:</p>
                    {existingAttachments.map(att => (
                      <div key={att.id} className="flex items-center justify-between p-2 rounded-lg bg-muted/40 border border-border text-xs">
                        <span className="truncate">{att.fileName}</span>
                        <button 
                          type="button" 
                          onClick={() => handleRemoveExistingAttachment(att.id)}
                          className="text-destructive hover:text-destructive/80 p-1"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* New Files to upload */}
                {newFiles.length > 0 && (
                  <div className="space-y-1.5 mt-2">
                    <p className="text-xs font-medium text-primary">Novos arquivos a enviar:</p>
                    {newFiles.map((file, idx) => (
                      <div key={idx} className="flex items-center justify-between p-2 rounded-lg bg-primary/5 border border-primary/20 text-xs">
                        <span className="truncate">{file.name} ({(file.size / 1024).toFixed(1)} KB)</span>
                        <button 
                          type="button" 
                          onClick={() => handleRemoveNewFile(idx)}
                          className="text-destructive hover:text-destructive/80 p-1"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <DialogFooter className="p-4 border-t border-border bg-card/50">
              <Button type="button" variant="outline" onClick={closeFormDialog}>
                Cancelar
              </Button>
              <Button 
                type="submit" 
                disabled={createArticleMutation.isPending || updateArticleMutation.isPending}
              >
                {createArticleMutation.isPending || updateArticleMutation.isPending ? 'Salvando...' : (articleToEdit ? 'Atualizar Artigo' : 'Publicar Artigo')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <ConfirmDialog 
        open={!!articleToDelete}
        onOpenChange={(open) => !open && setArticleToDelete(null)}
        onConfirm={() => {
          if (articleToDelete) {
            deleteArticleMutation.mutate(articleToDelete);
          }
        }}
        title="Excluir Artigo da Base de Conhecimento"
        description="Tem certeza que deseja excluir este artigo e todos os seus anexos permanentemente? Esta ação não pode ser desfeita."
        confirmText="Sim, Excluir"
        cancelText="Cancelar"
        variant="destructive"
      />
    </div>
  );
}
