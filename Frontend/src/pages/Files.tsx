import React, { useState, useRef, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { atomicCache } from '@/lib/cacheUtils';
import {
  Plus,
  Search,
  FileText,
  Download,
  Trash2,
  Edit,
  X,
  FolderOpen,
  FileCode,
  Image as ImageIcon,
  FileArchive,
  FileCheck,
  Star,
  Share2,
  MoreVertical,
  Eye,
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
import { FilePreviewModal } from '@/components/common/FilePreviewModal';
import { FileDropzone, getBaseFileName } from '@/components/common/FileDropzone';
import { DataTablePagination, usePagination } from '@/components/common/DataTablePagination';
import { fileService, SharedFile } from '@/services/fileService';
import { shareService, FileKiwiShareResult } from '@/services/shareService';
import { useSettings } from '@/contexts/SettingsContext';
import { useAsyncAction, useKeyedAsyncAction } from '@/hooks/useAsyncAction';
import { cn, downloadFile } from '@/lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { CategorySidebar, type CategorySidebarItem } from '@/components/common/CategorySidebar';

function getFileIcon(fileType: string) {
  switch (fileType?.toLowerCase()) {
    case 'pdf':
      return <FileText className="w-4 h-4 text-rose-500" />;
    case 'script':
      return <FileCode className="w-4 h-4 text-amber-500" />;
    case 'image':
      return <ImageIcon className="w-4 h-4 text-blue-500" />;
    case 'archive':
      return <FileArchive className="w-4 h-4 text-primary" />;
    case 'diagram':
      return <FileCheck className="w-4 h-4 text-emerald-500" />;
    default:
      return <FileText className="w-4 h-4 text-primary" />;
  }
}

export function Files() {
  const queryClient = useQueryClient();
  const lastAutoFilledNameRef = useRef<string | null>(null);
  const { uploadLimitMb } = useSettings();

  // Filters
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [favoriteOnly, setFavoriteOnly] = useState(false);

  // Dialogs
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [fileToEdit, setFileToEdit] = useState<SharedFile | null>(null);
  const [fileToDelete, setFileToDelete] = useState<string | null>(null);
  const [viewingFile, setViewingFile] = useState<SharedFile | null>(null);

  // Modal de Visualização Integrada (PDFs e Imagens)
  const [previewFile, setPreviewFile] = useState<{
    url: string;
    fileName: string;
    title: string;
    fileSize?: string;
  } | null>(null);

  const isPreviewableFile = (file: SharedFile) => {
    const ext = (file.originalName || file.name || file.fileUrl || '').split('.').pop()?.toLowerCase();
    const type = file.fileType?.toLowerCase();
    return (
      type === 'pdf' ||
      type === 'image' ||
      ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext || '')
    );
  };

  // Batch Selection & FileKiwi Share State
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [isBatchDownloading, setIsBatchDownloading] = useState(false);
  const [selectedFileIds, setSelectedFileIds] = useState<string[]>([]);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [shareResult, setShareResult] = useState<FileKiwiShareResult | null>(null);

  // Form state
  const [formName, setFormName] = useState('');
  const [formCategoryId, setFormCategoryId] = useState('');
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [customCategoryInput, setCustomCategoryInput] = useState('');

  const [formDescription, setFormDescription] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [formIsFavorite, setFormIsFavorite] = useState(false);

  // Query: Files
  const { data: files = [], isLoading } = useQuery({
    queryKey: ['shared-files'],
    queryFn: () => fileService.getFiles(),
  });

  // Query: Categories
  const { data: categories = [] } = useQuery({
    queryKey: ['shared-files-categories'],
    queryFn: () => fileService.getCategories(),
  });

  // Filtro no cliente
  const filteredFiles = useMemo(() => {
    const safeFiles = Array.isArray(files) ? files : [];
    return safeFiles
      .filter((file) => {
        const q = search.toLowerCase();
        const matchesSearch =
          !search ||
          file.name.toLowerCase().includes(q) ||
          (file.originalName && file.originalName.toLowerCase().includes(q)) ||
          (file.description && file.description.toLowerCase().includes(q)) ||
          (file.category?.name && file.category.name.toLowerCase().includes(q));
        const matchesCategory =
          selectedCategory === 'ALL' || file.categoryId === selectedCategory;
        const matchesFavorite = !favoriteOnly || file.isFavorite;
        return matchesSearch && matchesCategory && matchesFavorite;
      })
      .sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite));
  }, [files, search, selectedCategory, favoriteOnly]);

  const {
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedFiles,
  } = usePagination(filteredFiles, 12);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      ALL: Array.isArray(files) ? files.length : 0,
    };
    for (const c of categories) {
      counts[c.id] = Array.isArray(files)
        ? files.filter((f) => f.categoryId === c.id).length
        : 0;
    }
    return counts;
  }, [files, categories]);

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
  const uploadMutation = useMutation({
    mutationFn: fileService.createFile,
    onSuccess: (newFile) => {
      atomicCache.addItem(queryClient, ['shared-files'], newFile);
      queryClient.invalidateQueries({ queryKey: ['shared-files-categories'] });
      toast.success('Arquivo enviado com sucesso!');
      handleCloseUpload();
    },
    onError: (err: any) =>
      toast.error(err.response?.data?.error || 'Erro ao enviar arquivo.'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      fileService.updateFile(id, data),
    onSuccess: (updatedFile) => {
      atomicCache.updateItem(queryClient, ['shared-files'], updatedFile);
      queryClient.invalidateQueries({ queryKey: ['shared-files-categories'] });
      toast.success('Arquivo atualizado com sucesso!');
      setFileToEdit(null);
    },
    onError: () => toast.error('Erro ao atualizar arquivo.'),
  });

  const deleteMutation = useMutation({
    mutationFn: fileService.deleteFile,
    onSuccess: (_, deletedId) => {
      atomicCache.removeItem(queryClient, ['shared-files'], deletedId);
      queryClient.invalidateQueries({ queryKey: ['shared-files-categories'] });
      toast.success('Arquivo excluído com sucesso!');
      setFileToDelete(null);
    },
    onError: () => toast.error('Erro ao excluir arquivo.'),
  });

  const toggleFavoriteMutation = useMutation({
    mutationFn: fileService.toggleFavorite,
    onSuccess: (favFile) => {
      atomicCache.updateItem(queryClient, ['shared-files'], favFile);
      if (viewingFile?.id === favFile.id) {
        setViewingFile(favFile);
      }
    },
    onError: () => toast.error('Erro ao alternar favorito.'),
  });

  const handleOpenUpload = () => {
    lastAutoFilledNameRef.current = null;
    setFormName('');
    setFormCategoryId('');
    setIsCustomCategory(false);
    setCustomCategoryInput('');
    setFormDescription('');
    setSelectedFile(null);
    setFormIsFavorite(false);
    setIsUploadOpen(true);
  };

  const handleCloseUpload = () => {
    lastAutoFilledNameRef.current = null;
    setIsUploadOpen(false);
    setSelectedFile(null);
  };

  const handleOpenEdit = (file: SharedFile) => {
    setFileToEdit(file);
    setFormName(file.name);
    setFormCategoryId(file.categoryId || '');
    setIsCustomCategory(false);
    setCustomCategoryInput('');
    setFormDescription(file.description || '');
    setFormIsFavorite(file.isFavorite);
  };

  const favoriteAction = useKeyedAsyncAction<string>();
  const shareLockRef = useRef(false);
  const batchDownloadRef = useRef(false);

  const uploadAction = useAsyncAction(async () => {
    if (!selectedFile) {
      toast.error('Selecione um arquivo para enviar.');
      return;
    }

    const formData = new FormData();
    formData.append('file', selectedFile);
    if (formName.trim()) formData.append('name', formName.trim());
    if (!isCustomCategory && formCategoryId) formData.append('categoryId', formCategoryId);
    if (isCustomCategory && customCategoryInput.trim())
      formData.append('categoryName', customCategoryInput.trim());
    if (formDescription.trim()) formData.append('description', formDescription.trim());
    formData.append('isFavorite', String(formIsFavorite));

    try {
      await uploadMutation.mutateAsync(formData);
    } catch {
      // Erro já tratado pelo onError da mutation
    }
  });

  const handleUploadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    uploadAction.execute();
  };

  const editAction = useAsyncAction(async () => {
    if (!fileToEdit) return;

    try {
      await updateMutation.mutateAsync({
        id: fileToEdit.id,
        data: {
          name: formName.trim() || fileToEdit.name,
          categoryId: !isCustomCategory ? formCategoryId : undefined,
          categoryName: isCustomCategory ? customCategoryInput.trim() : undefined,
          description: formDescription.trim() || undefined,
          isFavorite: formIsFavorite,
        },
      });
    } catch {
      // Erro já tratado pelo onError da mutation
    }
  });

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    editAction.execute();
  };

  const handleDownload = (fileUrl: string, originalName?: string | null) => {
    downloadFile(fileUrl, originalName);
  };

  const handleToggleSelectFile = (id: string) => {
    setSelectedFileIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      setIsSelectionMode(next.length > 0);
      return next;
    });
  };

  const handleSelectAllFiles = () => {
    if (selectedFileIds.length === filteredFiles.length) {
      setSelectedFileIds([]);
    } else {
      setSelectedFileIds(filteredFiles.map((f) => f.id));
    }
  };

  const handleCancelSelection = () => {
    setIsSelectionMode(false);
    setSelectedFileIds([]);
  };

  const handleBatchDownload = async () => {
    if (batchDownloadRef.current) return;
    const targetFiles = filteredFiles.filter(
      (f) => selectedFileIds.includes(f.id) && !!f.fileUrl
    );
    if (targetFiles.length === 0) return;

    batchDownloadRef.current = true;
    setIsBatchDownloading(true);
    toast.info(
      `Iniciando download de ${targetFiles.length} ${
        targetFiles.length === 1 ? 'arquivo' : 'arquivos'
      }...`
    );

    try {
      for (let i = 0; i < targetFiles.length; i++) {
        const file = targetFiles[i];
        downloadFile(file.fileUrl, file.originalName || file.name);
        if (i < targetFiles.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 650));
        }
      }
      toast.success(
        `${targetFiles.length} ${
          targetFiles.length === 1 ? 'download iniciado' : 'downloads iniciados'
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
    const targetIds = customIds || selectedFileIds;
    if (targetIds.length === 0) return;
    shareLockRef.current = true;
    setIsShareModalOpen(true);
    setIsSharing(true);
    setShareResult(null);

    try {
      const items = targetIds.map((id) => ({ id, type: 'FILE' as const }));
      const result = await shareService.shareViaFileKiwi(items, 'Arquivos SCTI');
      setShareResult(result);
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Erro ao gerar link de compartilhamento.');
      setIsShareModalOpen(false);
    } finally {
      shareLockRef.current = false;
      setIsSharing(false);
    }
  };

  const handleCardClick = (file: SharedFile, e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, [role="menuitem"], .no-row-click')) {
      return;
    }
    if (isSelectionMode) {
      handleToggleSelectFile(file.id);
      return;
    }
    if (isPreviewableFile(file) && file.fileUrl) {
      setPreviewFile({
        url: file.fileUrl,
        fileName: file.originalName || file.name,
        title: file.name,
        fileSize: file.fileSize,
      });
      return;
    }
    setViewingFile(file);
  };

  const hasActiveFilters =
    Boolean(search) || selectedCategory !== 'ALL' || favoriteOnly;

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-[1400px] mx-auto pb-12">
      {/* Top Header Padrão SCTI */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Repositório de Arquivos
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
          {!isSelectionMode ? (
            <Button
              className="w-full sm:w-auto shrink-0 gap-2"
              onClick={handleOpenUpload}
            >
              <Plus className="w-4 h-4" />
              Fazer Upload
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
                onClick={handleSelectAllFiles}
                disabled={isBatchDownloading || isSharing}
                className="text-xs h-8"
              >
                {selectedFileIds.length > 0 &&
                selectedFileIds.length === filteredFiles.length
                  ? 'Desmarcar'
                  : 'Selecionar todos'}
              </Button>
              <Button
                size="sm"
                onClick={() => handleGenerateShareLink()}
                disabled={selectedFileIds.length === 0 || isBatchDownloading}
                loading={isSharing}
                loadingText="Compartilhando..."
                className="text-xs h-8 gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white border-transparent"
              >
                <Share2 className="w-3.5 h-3.5" />
                Compartilhar ({selectedFileIds.length})
              </Button>
              <Button
                size="sm"
                onClick={handleBatchDownload}
                disabled={selectedFileIds.length === 0 || isSharing}
                loading={isBatchDownloading}
                loadingText="Baixando..."
                className="text-xs h-8 gap-1.5 bg-blue-600 hover:bg-blue-700 text-white border-transparent"
              >
                <Download className="w-3.5 h-3.5" />
                {`Baixar (${selectedFileIds.length})`}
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
            ariaLabel="Categorias de arquivos"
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
              placeholder="Pesquisar por nome do arquivo, extensão ou categoria..."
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
      ) : filteredFiles.length === 0 ? (
        <div className="py-16 text-center bg-card rounded-lg border border-dashed border-border flex flex-col items-center justify-center p-6">
          <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground mb-3">
            <FolderOpen className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-foreground">
            Nenhum arquivo encontrado
          </h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm">
            {hasActiveFilters
              ? 'Nenhum arquivo corresponde aos filtros aplicados.'
              : 'Envie manuais, scripts, instaladores ou diagramas de rede para o repositório.'}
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
              {paginatedFiles.map((file) => {
                const isSelected = selectedFileIds.includes(file.id);
                const subtitle = `${file.fileSize}${file.description ? ` • ${file.description}` : ''}`;

                return (
                  <motion.div
                    key={file.id}
                    layout="position"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ type: "spring", stiffness: 350, damping: 30 }}
                    className="min-w-0"
                  >
              <Card
                key={file.id}
                onClick={(e) => handleCardClick(file, e)}
                className={cn(
                  'group relative rounded-lg border bg-card hover:border-primary/40 transition-colors duration-200 p-4 flex flex-col justify-between gap-3 h-[160px] cursor-pointer',
                  file.isFavorite && !isSelected && 'border-amber-500/30',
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
                      {file.category?.name || 'Documentos'}
                    </Badge>
                    {file.fileType && (
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0 uppercase font-mono">
                        {file.fileType}
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-0.5 no-row-click shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      loading={favoriteAction.isLoading(file.id)}
                      onClick={(e) => {
                        e.stopPropagation();
                        favoriteAction.run(file.id, async () => {
                          try {
                            await toggleFavoriteMutation.mutateAsync(file.id);
                          } catch {
                            // Erro já tratado no onError da mutation
                          }
                        });
                      }}
                      title={file.isFavorite ? 'Remover dos favoritos' : 'Favoritar'}
                      className={cn(
                        'h-7 w-7',
                        file.isFavorite
                          ? 'text-amber-500 hover:text-amber-600'
                          : 'text-muted-foreground/50 hover:text-amber-500'
                      )}
                    >
                      <Star className={cn('w-4 h-4', file.isFavorite && 'fill-amber-500')} />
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
                        {isPreviewableFile(file) && file.fileUrl && (
                          <DropdownMenuItem onClick={() => setPreviewFile({
                            url: file.fileUrl,
                            fileName: file.originalName || file.name,
                            title: file.name,
                            fileSize: file.fileSize,
                          })}>
                            <Eye className="w-4 h-4 mr-2" />
                            Visualizar
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem onClick={() => setViewingFile(file)}>
                          <FileText className="w-4 h-4 mr-2" />
                          Detalhes
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleOpenEdit(file)}>
                          <Edit className="w-4 h-4 mr-2" />
                          Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={isSharing}
                          onClick={() => {
                            setSelectedFileIds([file.id]);
                            handleGenerateShareLink([file.id]);
                          }}
                        >
                          <Share2 className="w-4 h-4 mr-2" />
                          Compartilhar
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onClick={() => setFileToDelete(file.id)}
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
                    {getFileIcon(file.fileType)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3
                      className="font-semibold text-sm text-foreground group-hover:text-primary transition-colors truncate leading-tight"
                      title={file.name}
                    >
                      {file.name}
                    </h3>
                    <p
                      className="text-xs text-muted-foreground truncate mt-0.5"
                      title={subtitle}
                    >
                      {subtitle}
                    </p>
                  </div>
                </div>

                {/* 3. Bottom Row: Standard Download Button or Batch Selection Checkbox */}
                <div className="no-row-click">
                  {isSelectionMode ? (
                    <div
                      onClick={() => handleToggleSelectFile(file.id)}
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
                        onCheckedChange={() => handleToggleSelectFile(file.id)}
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleDownload(file.fileUrl, file.originalName || file.name)}
                        className="flex-1 h-8 text-xs font-medium bg-muted/20 hover:bg-primary/10 hover:text-primary hover:border-primary/40 flex items-center justify-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download</span>
                      </Button>
                      <div
                        onClick={() => handleToggleSelectFile(file.id)}
                        title="Selecionar arquivo"
                        className="h-8 w-8 rounded-md border border-border bg-muted/20 hover:bg-primary/10 hover:border-primary/40 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                      >
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() => handleToggleSelectFile(file.id)}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </div>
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
            itemLabel="arquivos"
            className="rounded-lg border bg-card"
          />
        </div>
      )}
        </div>
      </div>

      {/* Modal de Detalhes Padrão SCTI (DetailsModal com as props corretas: isOpen, onClose, details) */}
      {viewingFile && (
        <DetailsModal
          isOpen={!!viewingFile}
          onClose={() => setViewingFile(null)}
          title={viewingFile.name}
          description={viewingFile.category?.name || 'Documentos'}
          headerPrefix={
            <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
              {getFileIcon(viewingFile.fileType)}
            </div>
          }
          details={[
            { label: 'Categoria', value: viewingFile.category?.name || 'Documentos' },
            { label: 'Tipo / Formato', value: viewingFile.fileType?.toUpperCase() || 'Arquivo' },
            { label: 'Tamanho', value: viewingFile.fileSize || 'N/A' },
            { label: 'Nome Original', value: viewingFile.originalName || viewingFile.name },
            {
              label: 'Enviado por',
              value: viewingFile.uploadedBy?.name || 'Equipe TI',
            },
            {
              label: 'Data de Envio',
              value: viewingFile.createdAt
                ? new Date(viewingFile.createdAt).toLocaleDateString('pt-BR')
                : 'N/A',
            },
            {
              label: 'Descrição / Instruções',
              value:
                viewingFile.description && viewingFile.description.length > 0
                  ? viewingFile.description
                  : 'Nenhuma descrição informada para este documento.',
            },
            {
              label: 'Arquivo Anexo',
              value: (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-xs font-mono truncate">
                    {viewingFile.originalName || viewingFile.name}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isPreviewableFile(viewingFile) && viewingFile.fileUrl && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs gap-1.5"
                        onClick={() => {
                          setPreviewFile({
                            url: viewingFile.fileUrl,
                            fileName: viewingFile.originalName || viewingFile.name,
                            title: viewingFile.name,
                            fileSize: viewingFile.fileSize,
                          });
                        }}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Visualizar
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs gap-1.5"
                      onClick={() =>
                        handleDownload(
                          viewingFile.fileUrl,
                          viewingFile.originalName || viewingFile.name
                        )
                      }
                    >
                      <Download className="w-3.5 h-3.5" />
                      Baixar
                    </Button>
                  </div>
                </div>
              ),
            },
          ]}
        />
      )}

      {/* Dialog: Upload File Padrão SCTI */}
      <Dialog
        open={isUploadOpen}
        onOpenChange={(open) => {
          if ((uploadAction.isLoading || uploadMutation.isPending) && !open) return;
          if (!open) handleCloseUpload();
        }}
      >
        <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
          <DialogHeader className="border-b pb-3">
            <DialogTitle className="flex items-center gap-2">
              <FolderOpen className="w-5 h-5 text-primary" />
              Novo Arquivo
            </DialogTitle>
            
          </DialogHeader>

          <form onSubmit={handleUploadSubmit} className="space-y-4 pt-2">
            {/* Upload de Anexo seguindo Regra 2 do DECISOES.md */}
            <div className="space-y-2">
              <Label>
                Arquivo <span className="text-destructive">*</span>
              </Label>
              <FileDropzone
                multiple={false}
                compact
                maxSizeMb={uploadLimitMb}
                pasteActive={isUploadOpen}
                onFilesSelected={([file]) => {
                  if (!file) return;
                  setSelectedFile(file);
                  const suggestedName = getBaseFileName(file.name);
                  if (!formName.trim() || formName === lastAutoFilledNameRef.current) {
                    setFormName(suggestedName);
                    lastAutoFilledNameRef.current = suggestedName;
                  }
                }}
              />

              {selectedFile && (
                <div className="w-full bg-muted/30 border rounded-md p-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 text-primary shrink-0" />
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
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="upload-name">Nome de Exibição</Label>
              <Input
                id="upload-name"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Ex: Manual de Configuração Mikrotik"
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
              <Label htmlFor="upload-desc">Descrição ou Instruções</Label>
              <Textarea
                id="upload-desc"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Finalidade deste arquivo e informações adicionais..."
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
                onClick={handleCloseUpload}
                disabled={uploadAction.isLoading || uploadMutation.isPending}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={!selectedFile}
                loading={uploadAction.isLoading || uploadMutation.isPending}
                loadingText="Enviando..."
              >
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog: Edit File metadata Padrão SCTI */}
      <Dialog
        open={!!fileToEdit}
        onOpenChange={(open) => {
          if ((editAction.isLoading || updateMutation.isPending) && !open) return;
          if (!open) setFileToEdit(null);
        }}
      >
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader className="border-b pb-3">
            <DialogTitle className="flex items-center gap-2">
              <Edit className="w-5 h-5 text-primary" />
              Editar Arquivo
            </DialogTitle>
            
          </DialogHeader>

          <form onSubmit={handleEditSubmit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit-name">Nome de Exibição <span className="text-destructive ml-0.5">*</span></Label>
              <Input
                id="edit-name"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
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
              <Label htmlFor="edit-desc">Descrição ou Instruções</Label>
              <Textarea
                id="edit-desc"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Finalidade deste arquivo..."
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
                onClick={() => setFileToEdit(null)}
                disabled={editAction.isLoading || updateMutation.isPending}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                loading={editAction.isLoading || updateMutation.isPending}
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
        open={!!fileToDelete}
        onOpenChange={(open) => !open && setFileToDelete(null)}
        onConfirm={async () => {
          if (fileToDelete) {
            await deleteMutation.mutateAsync(fileToDelete);
          }
        }}
        loadingText="Excluindo..."
        title="Excluir Arquivo"
        description="Tem certeza que deseja excluir este arquivo do repositório? Ele será removido permanentemente do disco."
      />

      {/* Modal de Compartilhamento FileKiwi */}
      <ShareModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        isLoading={isSharing}
        result={shareResult}
        selectedCount={selectedFileIds.length}
      />

      {/* Visualizador Integrado de Arquivos (PDFs e Imagens) */}
      <FilePreviewModal
        isOpen={!!previewFile}
        onClose={() => setPreviewFile(null)}
        url={previewFile?.url || null}
        fileName={previewFile?.fileName}
        title={previewFile?.title}
        fileSize={previewFile?.fileSize}
      />
    </div>
  );
}
