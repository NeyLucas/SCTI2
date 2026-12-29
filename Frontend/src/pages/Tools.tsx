import React, { useState, useRef, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { atomicCache } from '@/lib/cacheUtils';
import {
  Search,
  Wrench,
  Download,
  Plus,
  ExternalLink,
  Trash2,
  Edit,
  X,
  Star,
  Share2,
  MoreVertical,
  Eye,
  HardDrive,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';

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
import { ShareModal } from '@/components/common/ShareModal';
import { FileDropzone, getBaseFileName } from '@/components/common/FileDropzone';
import { DataTablePagination, usePagination } from '@/components/common/DataTablePagination';
import { toolService, InternalTool } from '@/services/toolService';
import { shareService, FileKiwiShareResult } from '@/services/shareService';
import { useSettings } from '@/contexts/SettingsContext';
import { useAsyncAction, useKeyedAsyncAction } from '@/hooks/useAsyncAction';
import { isValidUrl } from '@/lib/masks';
import { cn, downloadFile } from '@/lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { CategorySidebar, type CategorySidebarItem } from '@/components/common/CategorySidebar';

export function Tools() {
  const queryClient = useQueryClient();
  const lastAutoFilledNameRef = useRef<string | null>(null);
  const { uploadLimitMb } = useSettings();

  // Filters
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [favoriteOnly, setFavoriteOnly] = useState(false);

  // Dialogs
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [toolToEdit, setToolToEdit] = useState<InternalTool | null>(null);
  const [toolToDelete, setToolToDelete] = useState<string | null>(null);
  const [viewingTool, setViewingTool] = useState<InternalTool | null>(null);

  // Batch Selection & FileKiwi Share State
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [isBatchDownloading, setIsBatchDownloading] = useState(false);
  const [selectedToolIds, setSelectedToolIds] = useState<string[]>([]);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [shareResult, setShareResult] = useState<FileKiwiShareResult | null>(null);

  // Form State
  const [formName, setFormName] = useState('');
  const [formCategoryId, setFormCategoryId] = useState('');
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [customCategoryInput, setCustomCategoryInput] = useState('');

  const [formVersion, setFormVersion] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formExternalUrl, setFormExternalUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [removeExistingFile, setRemoveExistingFile] = useState(false);
  const [formIsFavorite, setFormIsFavorite] = useState(false);

  // Query: Tools
  const { data: tools = [], isLoading } = useQuery({
    queryKey: ['internal-tools'],
    queryFn: () => toolService.getTools(),
  });

  // Query: Categories
  const { data: categories = [] } = useQuery({
    queryKey: ['internal-tools-categories'],
    queryFn: () => toolService.getCategories(),
  });

  // Filtro no cliente
  const filteredTools = useMemo(() => {
    const safeTools = Array.isArray(tools) ? tools : [];
    return safeTools
      .filter((tool) => {
        const q = search.toLowerCase();
        const matchesSearch =
          !search ||
          tool.name.toLowerCase().includes(q) ||
          (tool.version && tool.version.toLowerCase().includes(q)) ||
          (tool.fileName && tool.fileName.toLowerCase().includes(q)) ||
          (tool.description && tool.description.toLowerCase().includes(q)) ||
          (tool.category?.name && tool.category.name.toLowerCase().includes(q));
        const matchesCategory =
          selectedCategory === 'ALL' || tool.categoryId === selectedCategory;
        const matchesFavorite = !favoriteOnly || tool.isFavorite;
        return matchesSearch && matchesCategory && matchesFavorite;
      })
      .sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite));
  }, [tools, search, selectedCategory, favoriteOnly]);

  const {
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedTools,
  } = usePagination(filteredTools, 12);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      ALL: Array.isArray(tools) ? tools.length : 0,
    };
    for (const c of categories) {
      counts[c.id] = Array.isArray(tools)
        ? tools.filter((t) => t.categoryId === c.id).length
        : 0;
    }
    return counts;
  }, [tools, categories]);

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
    mutationFn: toolService.createTool,
    onSuccess: (newTool) => {
      atomicCache.addItem(queryClient, ['internal-tools'], newTool);
      queryClient.invalidateQueries({ queryKey: ['internal-tools-categories'] });
      toast.success('Ferramenta cadastrada com sucesso!');
      handleCloseDialog();
    },
    onError: () => toast.error('Erro ao cadastrar ferramenta.'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, formData }: { id: string; formData: FormData }) =>
      toolService.updateTool(id, formData),
    onSuccess: (updatedTool) => {
      atomicCache.updateItem(queryClient, ['internal-tools'], updatedTool);
      queryClient.invalidateQueries({ queryKey: ['internal-tools-categories'] });
      toast.success('Ferramenta atualizada com sucesso!');
      handleCloseDialog();
    },
    onError: () => toast.error('Erro ao atualizar ferramenta.'),
  });

  const deleteMutation = useMutation({
    mutationFn: toolService.deleteTool,
    onSuccess: (_, deletedId) => {
      atomicCache.removeItem(queryClient, ['internal-tools'], deletedId);
      queryClient.invalidateQueries({ queryKey: ['internal-tools-categories'] });
      toast.success('Ferramenta excluída com sucesso!');
      setToolToDelete(null);
    },
    onError: () => toast.error('Erro ao excluir ferramenta.'),
  });

  const toggleFavoriteMutation = useMutation({
    mutationFn: toolService.toggleFavorite,
    onSuccess: (favTool) => {
      atomicCache.updateItem(queryClient, ['internal-tools'], favTool);
      if (viewingTool?.id === favTool.id) {
        setViewingTool(favTool);
      }
    },
    onError: () => toast.error('Erro ao alternar favorito.'),
  });

  const handleOpenDialog = (tool?: InternalTool) => {
    lastAutoFilledNameRef.current = null;
    if (tool) {
      setToolToEdit(tool);
      setFormName(tool.name);
      setFormCategoryId(tool.categoryId || '');
      setIsCustomCategory(false);
      setCustomCategoryInput('');
      setFormVersion(tool.version || '');
      setFormDescription(tool.description || '');
      setFormExternalUrl(tool.externalUrl || '');
      setSelectedFile(null);
      setRemoveExistingFile(false);
      setFormIsFavorite(tool.isFavorite);
    } else {
      setToolToEdit(null);
      setFormName('');
      setFormCategoryId('');
      setIsCustomCategory(false);
      setCustomCategoryInput('');
      setFormVersion('');
      setFormDescription('');
      setFormExternalUrl('');
      setSelectedFile(null);
      setRemoveExistingFile(false);
      setFormIsFavorite(false);
    }
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    lastAutoFilledNameRef.current = null;
    setIsDialogOpen(false);
    setToolToEdit(null);
    setSelectedFile(null);
  };

  const favoriteAction = useKeyedAsyncAction<string>();
  const shareLockRef = useRef(false);
  const batchDownloadRef = useRef(false);

  const saveAction = useAsyncAction(async () => {
    if (!formName.trim()) {
      toast.error('Informe o nome da ferramenta.');
      return;
    }

    if (formExternalUrl.trim() && !isValidUrl(formExternalUrl.trim())) {
      toast.error('URL externa inválida! Deve começar com http:// ou https://');
      return;
    }

    const formData = new FormData();
    formData.append('name', formName.trim());
    if (!isCustomCategory && formCategoryId) formData.append('categoryId', formCategoryId);
    if (isCustomCategory && customCategoryInput.trim())
      formData.append('categoryName', customCategoryInput.trim());
    if (formVersion.trim()) formData.append('version', formVersion.trim());
    if (formDescription.trim()) formData.append('description', formDescription.trim());
    if (formExternalUrl.trim()) formData.append('externalUrl', formExternalUrl.trim());
    formData.append('isFavorite', String(formIsFavorite));

    if (selectedFile) {
      formData.append('file', selectedFile);
    }

    try {
      if (toolToEdit) {
        if (removeExistingFile) {
          formData.append('removeFile', 'true');
        }
        await updateMutation.mutateAsync({ id: toolToEdit.id, formData });
      } else {
        await createMutation.mutateAsync(formData);
      }
    } catch {
      // Erro já tratado no onError da mutation
    }
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveAction.execute();
  };

  const handleDownload = (fileUrl: string, fileName?: string | null) => {
    downloadFile(fileUrl, fileName);
  };

  const handleOpenExternal = (url: string) => {
    let formatted = url;
    if (!formatted.startsWith('http://') && !formatted.startsWith('https://')) {
      formatted = `https://${formatted}`;
    }
    window.open(formatted, '_blank', 'noopener,noreferrer');
  };

  const handleToggleSelectTool = (id: string) => {
    setSelectedToolIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      setIsSelectionMode(next.length > 0);
      return next;
    });
  };

  const handleSelectAllTools = () => {
    const downloadableTools = filteredTools.filter((t) => !!t.fileUrl);
    if (selectedToolIds.length === downloadableTools.length) {
      setSelectedToolIds([]);
    } else {
      setSelectedToolIds(downloadableTools.map((t) => t.id));
    }
  };

  const handleCancelSelection = () => {
    setIsSelectionMode(false);
    setSelectedToolIds([]);
  };

  const handleBatchDownload = async () => {
    if (batchDownloadRef.current) return;
    const targetTools = filteredTools.filter(
      (t) => selectedToolIds.includes(t.id) && !!t.fileUrl
    );
    if (targetTools.length === 0) return;

    batchDownloadRef.current = true;
    setIsBatchDownloading(true);
    toast.info(
      `Iniciando download de ${targetTools.length} ${
        targetTools.length === 1 ? 'ferramenta' : 'ferramentas'
      }...`
    );

    try {
      for (let i = 0; i < targetTools.length; i++) {
        const tool = targetTools[i];
        downloadFile(tool.fileUrl!, tool.fileName || `${tool.name}.exe`);
        if (i < targetTools.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 650));
        }
      }
      toast.success(
        `${targetTools.length} ${
          targetTools.length === 1 ? 'download iniciado' : 'downloads iniciados'
        }!`
      );
      handleCancelSelection();
    } finally {
      batchDownloadRef.current = false;
      setIsBatchDownloading(false);
    }
  };

  const handleGenerateShareLink = async (customIds?: string[]) => {
    if (shareLockRef.current || isSharing) return;
    const targetIds = customIds || selectedToolIds;
    if (targetIds.length === 0) return;
    shareLockRef.current = true;
    setIsShareModalOpen(true);
    setIsSharing(true);
    setShareResult(null);

    try {
      const items = targetIds.map((id) => ({ id, type: 'TOOL' as const }));
      const result = await shareService.shareViaFileKiwi(items, 'Ferramentas SCTI');
      setShareResult(result);
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Erro ao gerar link de compartilhamento.');
      setIsShareModalOpen(false);
    } finally {
      shareLockRef.current = false;
      setIsSharing(false);
    }
  };

  const handleCardClick = (tool: InternalTool, e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, [role="menuitem"], .no-row-click')) {
      return;
    }
    if (isSelectionMode) {
      if (tool.fileUrl) {
        handleToggleSelectTool(tool.id);
      } else {
        toast.error('Apenas ferramentas com arquivo local podem ser compartilhadas.');
      }
      return;
    }
    setViewingTool(tool);
  };

  const hasActiveFilters =
    Boolean(search) || selectedCategory !== 'ALL' || favoriteOnly;

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-[1400px] mx-auto pb-12">
      {/* Top Header Padrão SCTI */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Ferramentas e Utilitários
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
          {!isSelectionMode ? (
            <Button
              onClick={() => handleOpenDialog()}
              className="w-full sm:w-auto shrink-0 gap-2"
            >
              <Plus className="w-4 h-4" />
              Nova Ferramenta
            </Button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto bg-card p-1.5 rounded-lg border">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCancelSelection}
                disabled={isBatchDownloading || isSharing}
                className="text-xs h-8"
              >
                Cancelar
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleSelectAllTools}
                disabled={isBatchDownloading || isSharing}
                className="text-xs h-8"
              >
                {selectedToolIds.length > 0 &&
                selectedToolIds.length === filteredTools.filter((t) => !!t.fileUrl).length
                  ? 'Desmarcar'
                  : 'Selecionar todos'}
              </Button>
              <Button
                size="sm"
                onClick={() => handleGenerateShareLink()}
                disabled={selectedToolIds.length === 0 || isBatchDownloading}
                loading={isSharing}
                loadingText="Compartilhando..."
                className="text-xs h-8 gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white border-transparent"
              >
                <Share2 className="w-3.5 h-3.5" />
                Compartilhar ({selectedToolIds.length})
              </Button>
              <Button
                size="sm"
                onClick={handleBatchDownload}
                disabled={selectedToolIds.length === 0 || isSharing}
                loading={isBatchDownloading}
                loadingText="Baixando..."
                className="text-xs h-8 gap-1.5 bg-blue-600 hover:bg-blue-700 text-white border-transparent"
              >
                <Download className="w-3.5 h-3.5" />
                {`Baixar (${selectedToolIds.length})`}
              </Button>
            </div>
          )}
        </div>
      </div>

      <div className={showCategorySidebar ? 'flex flex-col lg:flex-row items-start gap-4' : 'space-y-6'}>
        {showCategorySidebar && (
          <CategorySidebar
            title="Categorias"
            items={categorySidebarItems}
            activeId={selectedCategory}
            onSelect={(id) => setSelectedCategory(id)}
            ariaLabel="Categorias de ferramentas"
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
              placeholder="Pesquisar por nome, versão, executável ou descrição..."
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
      ) : filteredTools.length === 0 ? (
        <div className="py-16 text-center bg-card rounded-lg border border-dashed border-border flex flex-col items-center justify-center p-6">
          <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground mb-3">
            <Wrench className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-foreground">
            Nenhuma ferramenta encontrada
          </h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm">
            {hasActiveFilters
              ? 'Nenhuma ferramenta corresponde aos filtros selecionados.'
              : 'Cadastre utilitários, instaladores ou links para executáveis rápidos.'}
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
              {paginatedTools.map((tool) => {
                const hasFile = !!tool.fileUrl;
                const hasExternal = !!tool.externalUrl;
                const isSelected = selectedToolIds.includes(tool.id);
                const subtitle = tool.version
                  ? `v${tool.version}${tool.description ? ` • ${tool.description}` : ''}`
                  : tool.description || (tool.fileSize ? `${tool.fileSize}` : 'Utilitário interno');

                return (
                  <motion.div
                    key={tool.id}
                    layout="position"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ type: "spring", stiffness: 350, damping: 30 }}
                    className="min-w-0"
                  >
              <Card
                key={tool.id}
                onClick={(e) => handleCardClick(tool, e)}
                className={cn(
                  'group relative rounded-lg border bg-card hover:border-primary/40 transition-colors duration-200 p-4 flex flex-col justify-between gap-3 h-[160px] cursor-pointer',
                  tool.isFavorite && !isSelected && 'border-amber-500/30',
                  isSelected && 'ring-2 ring-primary border-primary bg-primary/[0.02]'
                )}
              >
                {/* 1. Header: Tag (Left) & Actions (Right) */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Badge
                      variant="secondary"
                      className="text-[11px] font-normal px-2 py-0.5 truncate max-w-[130px]"
                    >
                      {tool.category?.name || 'Utilitários'}
                    </Badge>
                    {tool.version && (
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0 font-mono">
                        v{tool.version}
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-0.5 no-row-click shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      loading={favoriteAction.isLoading(tool.id)}
                      onClick={(e) => {
                        e.stopPropagation();
                        favoriteAction.run(tool.id, async () => {
                          try {
                            await toggleFavoriteMutation.mutateAsync(tool.id);
                          } catch {
                            // Erro já tratado no onError da mutation
                          }
                        });
                      }}
                      title={tool.isFavorite ? 'Remover dos favoritos' : 'Favoritar'}
                      className={cn(
                        'h-7 w-7',
                        tool.isFavorite
                          ? 'text-amber-500 hover:text-amber-600'
                          : 'text-muted-foreground/50 hover:text-amber-500'
                      )}
                    >
                      <Star className={cn('w-4 h-4', tool.isFavorite && 'fill-amber-500')} />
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
                        <DropdownMenuItem onClick={() => setViewingTool(tool)}>
                          <Eye className="w-4 h-4 mr-2" />
                          Detalhes
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleOpenDialog(tool)}>
                          <Edit className="w-4 h-4 mr-2" />
                          Editar
                        </DropdownMenuItem>
                        {hasFile && (
                          <DropdownMenuItem
                            disabled={isSharing}
                            onClick={() => {
                              setSelectedToolIds([tool.id]);
                              handleGenerateShareLink([tool.id]);
                            }}
                          >
                            <Share2 className="w-4 h-4 mr-2" />
                            Compartilhar
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onClick={() => setToolToDelete(tool.id)}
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
                    <Wrench className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3
                      className="font-semibold text-sm text-foreground group-hover:text-primary transition-colors truncate leading-tight"
                      title={tool.name}
                    >
                      {tool.name}
                    </h3>
                    <p
                      className="text-xs text-muted-foreground truncate mt-0.5"
                      title={subtitle}
                    >
                      {subtitle}
                    </p>
                  </div>
                </div>

                {/* 3. Bottom Row: Standard Action Button or Batch Selection Checkbox */}
                <div className="no-row-click">
                  {isSelectionMode ? (
                    hasFile ? (
                      <div
                        onClick={() => handleToggleSelectTool(tool.id)}
                        className={cn(
                          'w-full h-8 px-3 rounded-md border flex items-center justify-between cursor-pointer transition-colors',
                          isSelected
                            ? 'bg-primary/10 border-primary text-primary font-medium'
                            : 'bg-muted/30 border-border hover:border-primary/40 text-muted-foreground hover:text-foreground'
                        )}
                      >
                        <span className="text-xs select-none">
                          {isSelected ? 'Selecionado' : 'Selecionar'}
                        </span>
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() => handleToggleSelectTool(tool.id)}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </div>
                    ) : (
                      <div className="w-full h-8 text-[11px] text-muted-foreground/60 flex items-center justify-center bg-muted/10 rounded-md border border-dashed border-border/50">
                        Sem arquivo
                      </div>
                    )
                  ) : hasFile ? (
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          handleDownload(tool.fileUrl!, tool.fileName || `${tool.name}.exe`)
                        }
                        className="flex-1 h-8 text-xs font-medium bg-muted/20 hover:bg-primary/10 hover:text-primary hover:border-primary/40 flex items-center justify-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download</span>
                      </Button>
                      <div
                        onClick={() => handleToggleSelectTool(tool.id)}
                        title="Selecionar ferramenta"
                        className="h-8 w-8 rounded-md border border-border bg-muted/20 hover:bg-primary/10 hover:border-primary/40 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                      >
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() => handleToggleSelectTool(tool.id)}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </div>
                    </div>
                  ) : hasExternal ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleOpenExternal(tool.externalUrl!)}
                      className="w-full h-8 text-xs font-medium bg-muted/20 hover:bg-primary/10 hover:text-primary hover:border-primary/40 flex items-center justify-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Abrir</span>
                    </Button>
                  ) : (
                    <div className="w-full h-8 text-xs text-muted-foreground flex items-center justify-center bg-muted/20 rounded-md border border-dashed border-border/60">
                      Sem arquivo anexado
                    </div>
                  )}
                </div>
              </Card>
                  </motion.div>
                );
              })}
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
            itemLabel="ferramentas"
            className="rounded-lg border bg-card"
          />
        </div>
      )}
        </div>
      </div>

      {/* Modal de Detalhes Padrão SCTI (DetailsModal com as props corretas: isOpen, onClose, details) */}
      {viewingTool && (
        <DetailsModal
          isOpen={!!viewingTool}
          onClose={() => setViewingTool(null)}
          title={viewingTool.name}
          description={viewingTool.category?.name || 'Utilitários'}
          headerPrefix={
            <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
              <Wrench className="w-5 h-5" />
            </div>
          }
          details={[
            { label: 'Categoria', value: viewingTool.category?.name || 'Utilitários' },
            {
              label: 'Versão',
              value: viewingTool.version ? `v${viewingTool.version}` : 'Não informada',
            },
            {
              label: 'Tamanho do Arquivo',
              value: viewingTool.fileSize || 'N/A',
            },
            {
              label: 'Data de Cadastro',
              value: viewingTool.createdAt
                ? new Date(viewingTool.createdAt).toLocaleDateString('pt-BR')
                : 'N/A',
            },
            {
              label: 'Descrição / Instruções',
              value:
                viewingTool.description && viewingTool.description.length > 0
                  ? viewingTool.description
                  : 'Nenhuma descrição informada para esta ferramenta.',
            },
            ...(viewingTool.fileUrl
              ? [
                  {
                    label: 'Instalador / Executável Local',
                    value: (
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-xs font-mono truncate">
                          {viewingTool.fileName || viewingTool.name}
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs gap-1.5 shrink-0"
                          onClick={() =>
                            handleDownload(
                              viewingTool.fileUrl!,
                              viewingTool.fileName || `${viewingTool.name}.exe`
                            )
                          }
                        >
                          <Download className="w-4 h-4" />
                        </Button>
                      </div>
                    ),
                  },
                ]
              : []),
            ...(viewingTool.externalUrl
              ? [
                  {
                    label: 'Link Externo',
                    value: (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs gap-1.5 mt-1"
                        onClick={() => handleOpenExternal(viewingTool.externalUrl!)}
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Abrir
                      </Button>
                    ),
                  },
                ]
              : []),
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
        <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
          <DialogHeader className="border-b pb-3">
            <DialogTitle className="flex items-center gap-2">
              <Wrench className="w-5 h-5 text-primary" />
              {toolToEdit ? 'Editar Ferramenta' : 'Nova Ferramenta'}
            </DialogTitle>
            
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1.5">
                <Label htmlFor="tool-name">
                  Nome da Ferramenta <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="tool-name"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Ex: AnyDesk, Advanced IP Scanner..."
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tool-version">Versão</Label>
                <Input
                  id="tool-version"
                  value={formVersion}
                  onChange={(e) => setFormVersion(e.target.value)}
                  placeholder="Ex: 8.0.1"
                />
              </div>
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
              <Label htmlFor="tool-desc">Descrição ou Instrução de Uso</Label>
              <Textarea
                id="tool-desc"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Finalidade desta ferramenta e instruções para a equipe..."
                rows={2}
                className="text-sm resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tool-url">Link Externo / Página de Download Oficial</Label>
              <Input
                id="tool-url"
                value={formExternalUrl}
                onChange={(e) => setFormExternalUrl(e.target.value)}
                placeholder="https://exemplo.com/download"
                className="font-mono text-sm"
              />
            </div>

            {/* File Upload Section seguindo Regra 2 do DECISOES.md */}
            <div className="space-y-2">
              <Label>Instalador / Executável</Label>

              <FileDropzone
                multiple={false}
                compact
                maxSizeMb={uploadLimitMb}
                pasteActive={isDialogOpen}
                onFilesSelected={([file]) => {
                  if (!file) return;
                  setSelectedFile(file);
                  setRemoveExistingFile(true);
                  const suggestedName = getBaseFileName(file.name);
                  if (!formName.trim() || (!toolToEdit && formName === lastAutoFilledNameRef.current)) {
                    setFormName(suggestedName);
                    lastAutoFilledNameRef.current = suggestedName;
                  }
                }}
              />

              {selectedFile ? (
                <div className="w-full bg-muted/30 border rounded-md p-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <HardDrive className="w-4 h-4 text-primary shrink-0" />
                    <span className="text-xs font-medium truncate">
                      {selectedFile.name}
                    </span>
                    <span className="text-[10px] text-muted-foreground font-mono shrink-0">
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10 shrink-0"
                    onClick={() => {
                      setSelectedFile(null);
                    }}
                    title="Remover arquivo selecionado"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              ) : toolToEdit?.fileName && !removeExistingFile ? (
                <div className="w-full bg-muted/30 border rounded-md p-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <HardDrive className="w-4 h-4 text-primary shrink-0" />
                    <span className="text-xs font-medium truncate">
                      {toolToEdit.fileName}
                    </span>
                    {toolToEdit.fileSize && (
                      <span className="text-[10px] text-muted-foreground font-mono shrink-0">
                      </span>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10 shrink-0"
                    onClick={() => setRemoveExistingFile(true)}
                    title="Remover anexo existente"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              ) : null}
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
        open={!!toolToDelete}
        onOpenChange={(open) => !open && setToolToDelete(null)}
        onConfirm={async () => {
          if (toolToDelete) {
            await deleteMutation.mutateAsync(toolToDelete);
          }
        }}
        loadingText="Excluindo..."
        title="Excluir Ferramenta"
        description="Tem certeza que deseja excluir esta ferramenta? O executável associado também será removido do servidor."
      />

      {/* Modal de Compartilhamento FileKiwi */}
      <ShareModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        isLoading={isSharing}
        result={shareResult}
        selectedCount={selectedToolIds.length}
      />
    </div>
  );
}
