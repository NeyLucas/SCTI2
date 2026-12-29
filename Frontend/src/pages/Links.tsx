import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { atomicCache } from '@/lib/cacheUtils';
import {
  Search,
  ExternalLink,
  Star,
  Plus,
  Globe,
  Trash2,
  Edit,
  Copy,
  Check,
  X,
  MoreVertical,
  Eye,
} from 'lucide-react';
import { toast } from 'sonner';
import { copyToClipboard } from '@/lib/clipboard';

import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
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
import { DetailsModal } from '@/components/ui/details-modal';
import { DataTablePagination, usePagination } from '@/components/common/DataTablePagination';
import { quickLinkService, QuickLink } from '@/services/quickLinkService';
import { isValidUrl } from '@/lib/masks';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { CategorySidebar, type CategorySidebarItem } from '@/components/common/CategorySidebar';
import { useAsyncAction, useKeyedAsyncAction } from '@/hooks/useAsyncAction';

export function Links() {
  const queryClient = useQueryClient();

  // Filtros
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [favoriteOnly, setFavoriteOnly] = useState(false);

  // Dialogs
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [linkToEdit, setLinkToEdit] = useState<QuickLink | null>(null);
  const [linkToDelete, setLinkToDelete] = useState<string | null>(null);
  const [viewingLink, setViewingLink] = useState<QuickLink | null>(null);

  // Form State
  const [formTitle, setFormTitle] = useState('');
  const [formUrl, setFormUrl] = useState('');
  const [formCategoryId, setFormCategoryId] = useState('');
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [customCategoryInput, setCustomCategoryInput] = useState('');

  const [formDescription, setFormDescription] = useState('');
  const [formIsFavorite, setFormIsFavorite] = useState(false);

  // Copied feedback
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Query: Links
  const { data: links = [], isLoading } = useQuery({
    queryKey: ['quick-links'],
    queryFn: () => quickLinkService.getLinks(),
  });

  // Query: Categories
  const { data: categories = [] } = useQuery({
    queryKey: ['quick-links-categories'],
    queryFn: () => quickLinkService.getCategories(),
  });

  // Filtro no cliente
  const filteredLinks = useMemo(() => {
    const safeLinks = Array.isArray(links) ? links : [];
    return safeLinks
      .filter((link) => {
        const q = search.toLowerCase();
        const matchesSearch =
          !search ||
          link.title.toLowerCase().includes(q) ||
          link.url.toLowerCase().includes(q) ||
          (link.description && link.description.toLowerCase().includes(q)) ||
          (link.category?.name && link.category.name.toLowerCase().includes(q));
        const matchesCategory =
          selectedCategory === 'ALL' || link.categoryId === selectedCategory;
        const matchesFavorite = !favoriteOnly || link.isFavorite;
        return matchesSearch && matchesCategory && matchesFavorite;
      })
      .sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite));
  }, [links, search, selectedCategory, favoriteOnly]);

  const {
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedLinks,
  } = usePagination(filteredLinks, 12);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      ALL: Array.isArray(links) ? links.length : 0,
    };
    for (const c of categories) {
      counts[c.id] = Array.isArray(links)
        ? links.filter((l) => l.categoryId === c.id).length
        : 0;
    }
    return counts;
  }, [links, categories]);

  const showCategorySidebar = categories.length >= 2;

  const categorySidebarItems = useMemo<CategorySidebarItem[]>(() => {
    return [
      { id: 'ALL', label: 'Todos', count: categoryCounts.ALL },
      ...categories.map((c) => ({
        id: c.id,
        label: c.name,
        count: categoryCounts[c.id] ?? 0,
      })),
    ];
  }, [categories, categoryCounts]);

  // Mutations
  const createMutation = useMutation({
    mutationFn: (data: Partial<QuickLink>) => quickLinkService.createLink(data),
    onSuccess: (newLink) => {
      atomicCache.addItem(queryClient, ['quick-links'], newLink);
      queryClient.invalidateQueries({ queryKey: ['quick-links-categories'] });
      toast.success('Link adicionado com sucesso!');
      handleCloseDialog();
    },
    onError: () => toast.error('Erro ao adicionar link.'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<QuickLink> }) =>
      quickLinkService.updateLink(id, data),
    onSuccess: (updatedLink) => {
      atomicCache.updateItem(queryClient, ['quick-links'], updatedLink);
      queryClient.invalidateQueries({ queryKey: ['quick-links-categories'] });
      toast.success('Link atualizado com sucesso!');
      handleCloseDialog();
    },
    onError: () => toast.error('Erro ao atualizar link.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => quickLinkService.deleteLink(id),
    onSuccess: (_, deletedId) => {
      atomicCache.removeItem(queryClient, ['quick-links'], deletedId);
      queryClient.invalidateQueries({ queryKey: ['quick-links-categories'] });
      toast.success('Link excluído com sucesso!');
      setLinkToDelete(null);
    },
    onError: () => toast.error('Erro ao excluir link.'),
  });

  const toggleFavoriteMutation = useMutation({
    mutationFn: (id: string) => quickLinkService.toggleFavorite(id),
    onSuccess: (favLink) => {
      atomicCache.updateItem(queryClient, ['quick-links'], favLink);
      if (viewingLink?.id === favLink.id) {
        setViewingLink(favLink);
      }
    },
    onError: () => toast.error('Erro ao alternar favorito.'),
  });

  const handleOpenDialog = (link?: QuickLink) => {
    if (link) {
      setLinkToEdit(link);
      setFormTitle(link.title);
      setFormUrl(link.url);
      setFormCategoryId(link.categoryId || '');
      setIsCustomCategory(false);
      setCustomCategoryInput('');
      setFormDescription(link.description || '');
      setFormIsFavorite(link.isFavorite);
    } else {
      setLinkToEdit(null);
      setFormTitle('');
      setFormUrl('');
      setFormCategoryId('');
      setIsCustomCategory(false);
      setCustomCategoryInput('');
      setFormDescription('');
      setFormIsFavorite(false);
    }
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setLinkToEdit(null);
  };

  const favoriteAction = useKeyedAsyncAction<string>();

  const saveAction = useAsyncAction(async () => {
    if (!formTitle.trim() || !formUrl.trim()) {
      toast.error('Preencha o título e a URL do link.');
      return;
    }

    let formattedUrl = formUrl.trim();
    if (!formattedUrl.startsWith('http://') && !formattedUrl.startsWith('https://')) {
      formattedUrl = `https://${formattedUrl}`;
    }

    if (!isValidUrl(formattedUrl)) {
      toast.error('URL inválida!');
      return;
    }

    const payload: any = {
      title: formTitle.trim(),
      url: formattedUrl,
      categoryId: !isCustomCategory ? formCategoryId : undefined,
      categoryName: isCustomCategory ? customCategoryInput.trim() : undefined,
      description: formDescription.trim() || undefined,
      isFavorite: formIsFavorite,
    };

    try {
      if (linkToEdit) {
        await updateMutation.mutateAsync({ id: linkToEdit.id, data: payload });
      } else {
        await createMutation.mutateAsync(payload);
      }
    } catch {
      // Erro já tratado no onError da mutation
    }
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveAction.execute();
  };

  const handleCopy = async (e: React.MouseEvent, id: string, url: string) => {
    e.stopPropagation();
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopiedId(id);
      toast.success('Link copiado para a área de transferência!');
      setTimeout(() => setCopiedId(null), 2000);
    } else {
      toast.error('Erro ao copiar link.');
    }
  };

  const handleOpenUrl = (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleCardClick = (link: QuickLink, e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, [role="menuitem"], .no-row-click')) {
      return;
    }
    setViewingLink(link);
  };

  const hasActiveFilters =
    Boolean(search) || selectedCategory !== 'ALL' || favoriteOnly;

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-[1400px] mx-auto pb-12">
      {/* Top Header Padrão SCTI */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Links Úteis
          </h1>
        </div>
        <Button className="w-full sm:w-auto shrink-0 gap-2" onClick={() => handleOpenDialog()}>
          <Plus className="w-4 h-4" />
          Novo Link
        </Button>
      </div>

      <div className={showCategorySidebar ? 'flex flex-col lg:flex-row items-start gap-4' : 'space-y-6'}>
        {showCategorySidebar && (
          <CategorySidebar
            title="Categorias"
            items={categorySidebarItems}
            activeId={selectedCategory}
            onSelect={(id) => setSelectedCategory(id)}
            ariaLabel="Categorias de links"
          />
        )}

        <div className="flex-1 min-w-0 w-full space-y-5">
      {/* Barra de Busca Padrão SCTI */}
      <div className="flex flex-col gap-3 bg-card p-3 rounded-lg border">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar por título, URL ou descrição..."
              className="pl-9 w-full h-9 text-xs"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <Button
            type="button"
            size="sm"
            variant={favoriteOnly ? 'default' : 'outline'}
            onClick={() => setFavoriteOnly(!favoriteOnly)}
            className={cn(
              'h-9 text-xs flex items-center gap-1.5 shrink-0',
              favoriteOnly && 'bg-amber-500 hover:bg-amber-600 text-white border-amber-500'
            )}
          >
            <Star className={cn('w-3.5 h-3.5', favoriteOnly && 'fill-current')} />
            <span className="hidden sm:inline">Favoritos</span>
          </Button>

          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch('');
                setSelectedCategory('ALL');
                setFavoriteOnly(false);
              }}
              className="h-9 text-xs text-muted-foreground hover:text-foreground shrink-0"
            >
              Limpar filtros
            </Button>
          )}
        </div>
      </div>

      {/* Grid de Blocos Padrão SCTI */}
      {isLoading ? (
        <div className={showCategorySidebar ? 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4'}>
          {[...Array(8)].map((_, i) => (
            <div
              key={i}
              className="h-[156px] rounded-lg bg-card/60 animate-pulse border border-border"
            />
          ))}
        </div>
      ) : filteredLinks.length === 0 ? (
        <div className="py-16 text-center bg-card rounded-lg border border-dashed border-border flex flex-col items-center justify-center p-6">
          <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground mb-3">
            <Globe className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-foreground">Nenhum link encontrado</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm">
            {hasActiveFilters
              ? 'Nenhum link corresponde aos filtros selecionados.'
              : 'Cadastre links úteis e portais de acesso frequente para a equipe.'}
          </p>
          {hasActiveFilters && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearch('');
                setSelectedCategory('ALL');
                setFavoriteOnly(false);
              }}
              className="mt-4 text-xs"
            >
              Limpar filtros
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className={showCategorySidebar ? 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4'}>
            <AnimatePresence mode="popLayout" initial={false}>
              {paginatedLinks.map((link) => (
                <motion.div
                  key={link.id}
                  layout="position"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ type: "spring", stiffness: 350, damping: 30 }}
                  className="min-w-0"
                >
            <Card
              key={link.id}
              onClick={(e) => handleCardClick(link, e)}
              className={cn(
                'group relative rounded-lg border bg-card hover:border-primary/40 transition-colors duration-200 p-4 flex flex-col justify-between gap-3 h-[160px] cursor-pointer',
                link.isFavorite && 'border-amber-500/30'
              )}
            >
              {/* 1. Header: Tag (Left) & Actions (Right) */}
              <div className="flex items-center justify-between gap-2">
                <Badge
                  variant="secondary"
                  className="text-[11px] font-normal px-2 py-0.5 truncate max-w-[130px]"
                >
                  {link.category?.name || 'Geral'}
                </Badge>

                <div className="flex items-center gap-0.5 no-row-click shrink-0">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    loading={favoriteAction.isLoading(link.id)}
                    onClick={(e) => {
                      e.stopPropagation();
                      favoriteAction.run(link.id, async () => {
                        try {
                          await toggleFavoriteMutation.mutateAsync(link.id);
                        } catch {
                          // Erro já tratado no onError da mutation
                        }
                      });
                    }}
                    title={link.isFavorite ? 'Remover dos favoritos' : 'Favoritar'}
                    className={cn(
                      'h-7 w-7',
                      link.isFavorite
                        ? 'text-amber-500 hover:text-amber-600'
                        : 'text-muted-foreground/50 hover:text-amber-500'
                    )}
                  >
                    <Star className={cn('w-4 h-4', link.isFavorite && 'fill-amber-500')} />
                  </Button>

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
                      <DropdownMenuItem onClick={() => setViewingLink(link)}>
                        <Eye className="w-4 h-4 mr-2" />
                        Detalhes
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleOpenDialog(link)}>
                        <Edit className="w-4 h-4 mr-2" />
                        Editar
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={(e) => handleCopy(e, link.id, link.url)}
                      >
                        <Copy className="w-4 h-4 mr-2" />
                        Copiar URL
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onClick={() => setLinkToDelete(link.id)}
                      >
                        <Trash2 className="w-4 h-4 mr-2" />
                        Excluir
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>

              {/* 2. Middle Row: Icon (Left) & Title/Subtitle (Right) */}
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-md bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                  <Globe className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3
                    className="font-semibold text-sm text-foreground group-hover:text-primary transition-colors truncate leading-tight"
                    title={link.title}
                  >
                    {link.title}
                  </h3>
                  <p
                    className="text-xs text-muted-foreground truncate mt-0.5"
                    title={link.description || link.url}
                  >
                    {link.description || link.url.replace(/^https?:\/\//, '')}
                  </p>
                </div>
              </div>

              {/* 3. Bottom Row: Standard URL Box */}
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenUrl(link.url);
                }}
                className="no-row-click w-full h-8 bg-muted/20 hover:bg-primary/10 border border-border hover:border-primary/40 rounded-md px-2.5 flex items-center justify-between cursor-pointer transition-colors group/url"
              >
                <div className="flex items-center gap-1.5 min-w-0 flex-1 pr-2">
                  <ExternalLink className="w-3.5 h-3.5 text-muted-foreground group-hover/url:text-primary shrink-0" />
                  <span className="text-xs text-muted-foreground group-hover/url:text-primary truncate font-mono">
                    {link.url.replace(/^https?:\/\//, '')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={(e) => handleCopy(e, link.id, link.url)}
                  title="Copiar URL"
                  className="p-1 text-muted-foreground hover:text-foreground hover:bg-background rounded transition-colors shrink-0"
                >
                  {copiedId === link.id ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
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
            pageSizeOptions={[12, 24, 48, 96]}
            itemLabel="links"
            className="rounded-lg border bg-card"
          />
        </div>
      )}
        </div>
      </div>

      {/* Modal de Detalhes Padrão SCTI (DetailsModal) */}
      {viewingLink && (
        <DetailsModal
          isOpen={!!viewingLink}
          onClose={() => setViewingLink(null)}
          title={viewingLink.title}
          description={viewingLink.category?.name || 'Geral'}
          headerPrefix={
            <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
              <Globe className="w-5 h-5" />
            </div>
          }
          details={[
            { label: 'Categoria', value: viewingLink.category?.name || 'Geral' },
            {
              label: 'Data de Cadastro',
              value: viewingLink.createdAt
                ? new Date(viewingLink.createdAt).toLocaleDateString('pt-BR')
                : 'N/A',
            },
            {
              label: 'Descrição / Instrução',
              value:
                viewingLink.description && viewingLink.description.length > 0
                  ? viewingLink.description
                  : 'Nenhuma descrição informada para este link.',
            },
            {
              label: 'Endereço URL',
              value: (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-xs font-mono truncate">{viewingLink.url}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs gap-1.5"
                      onClick={(e) => handleCopy(e, viewingLink.id, viewingLink.url)}
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      className="h-7 text-xs gap-1.5"
                      onClick={() => handleOpenUrl(viewingLink.url)}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              ),
            },
          ]}
        />
      )}

      {/* Dialog: Create / Edit Padrão SCTI */}
      <Dialog
        open={isDialogOpen}
        onOpenChange={(open) => {
          if ((saveAction.isLoading || createMutation.isPending || updateMutation.isPending) && !open) return;
          if (!open) handleCloseDialog();
        }}
      >
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader className="border-b pb-3">
            <DialogTitle className="flex items-center gap-2">
              <Globe className="w-5 h-5 text-primary" />
              {linkToEdit ? 'Editar Link Útil' : 'Novo Link Útil'}
            </DialogTitle>
            
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="link-title">
                Título do Link <span className="text-destructive">*</span>
              </Label>
              <Input
                id="link-title"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="Ex: Roteador Matriz, GLPI, Protheus..."
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="link-url">
                Endereço URL <span className="text-destructive">*</span>
              </Label>
              <Input
                id="link-url"
                value={formUrl}
                onChange={(e) => setFormUrl(e.target.value)}
                placeholder="https://exemplo.com ou 192.168.1.1"
                className="font-mono text-sm"
                required
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label>Categoria <span className="text-destructive ml-0.5">*</span></Label>
                <button
                  type="button"
                  onClick={() => setIsCustomCategory(!isCustomCategory)}
                  className="text-xs text-primary hover:underline font-medium"
                >
                  {isCustomCategory ? 'Selecionar existente' : '+ Criar nova categoria'}
                </button>
              </div>

              {isCustomCategory ? (
                <Input
                  value={customCategoryInput}
                  onChange={(e) => setCustomCategoryInput(e.target.value)}
                  placeholder="Nome da nova categoria"
                  autoFocus
                />
              ) : (
                <Select value={formCategoryId} onValueChange={setFormCategoryId} required>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione uma categoria" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((c: any) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="link-desc">Descrição ou Instrução</Label>
              <Textarea
                id="link-desc"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Breve resumo sobre o que este link acessa..."
                rows={2}
                className="text-sm resize-none"
              />
            </div>

            {/* Card de Favoritos seguindo Regra 3 do DECISOES.md */}
            <div
              onClick={() => setFormIsFavorite(!formIsFavorite)}
              className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border border-border cursor-pointer select-none"
            >
              <div className="flex items-center gap-3">
                <Star
                  className={cn(
                    'w-4 h-4',
                    formIsFavorite ? 'text-amber-500 fill-amber-500' : 'text-muted-foreground'
                  )}
                />
                <div>
                  <p className="text-sm font-semibold text-foreground leading-none">
                    Fixar nos Favoritos
                  </p>
                  
                </div>
              </div>
              <Checkbox
                checked={formIsFavorite}
                onCheckedChange={(checked) => setFormIsFavorite(Boolean(checked))}
                onClick={(e) => e.stopPropagation()}
              />
            </div>

            <DialogFooter className="pt-4 border-t mt-2 flex flex-row justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={handleCloseDialog}
                disabled={saveAction.isLoading || createMutation.isPending || updateMutation.isPending}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                loading={saveAction.isLoading || createMutation.isPending || updateMutation.isPending}
                loadingText="Salvando..."
              >
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirm Delete */}
      <ConfirmDialog
        open={!!linkToDelete}
        onOpenChange={(open) => !open && setLinkToDelete(null)}
        onConfirm={async () => {
          if (linkToDelete) {
            await deleteMutation.mutateAsync(linkToDelete);
          }
        }}
        loadingText="Excluindo..."
        title="Excluir Link Útil"
        description="Tem certeza que deseja excluir este link rápido? Esta ação não pode ser desfeita."
      />
    </div>
  );
}
