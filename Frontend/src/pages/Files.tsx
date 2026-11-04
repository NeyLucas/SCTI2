import React, { useState, useEffect, useRef } from 'react';
import {
  FileText,
  Plus,
  Search,
  Download,
  Trash2,
  Star,
  FileCode,
  FileImage,
  FileSpreadsheet,
  FileArchive,
  File as FileIcon,
  Loader2,
  Edit,
  Settings2,
  FolderOpen,
  Share2,
  CheckSquare,
  Square,
  X,
  Filter,
  MoreVertical,
  Eye,
  Paperclip,
  HardDrive,
  User as UserIcon,
  Calendar,
} from 'lucide-react';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { DetailsModal } from '@/components/ui/details-modal';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { ShareModal } from '@/components/common/ShareModal';

interface FileItem {
  id: string;
  name: string;
  description: string | null;
  category: string;
  fileType: string;
  filePath: string;
  fileName: string;
  fileSize: string;
  favorite: boolean;
  uploadedBy: string;
  createdAt: string;
}

const DEFAULT_CATEGORIES = ['Documentação', 'Manuais', 'Políticas', 'Planilhas', 'Mídia', 'Outros'];

export const Files: React.FC = () => {
  const [files, setFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todas');
  const [selectedFileType, setSelectedFileType] = useState<string>('Todos');
  const [filterFavorite, setFilterFavorite] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Modais e estados de edição/visualização
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingFile, setEditingFile] = useState<FileItem | null>(null);
  const [viewingFile, setViewingFile] = useState<FileItem | null>(null);
  const [deletingFile, setDeletingFile] = useState<FileItem | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Categorias dinâmicas
  const [categories, setCategories] = useState<string[]>(() => {
    const saved = localStorage.getItem('scti_file_categories');
    return saved ? JSON.parse(saved) : DEFAULT_CATEGORIES;
  });
  const [newCatName, setNewCatName] = useState('');

  // Form states
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Documentação');
  const [favorite, setFavorite] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [keepExistingFile, setKeepExistingFile] = useState(true);

  // Seleção em lote para compartilhamento via FileKiwi
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedFileIds, setSelectedFileIds] = useState<string[]>([]);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchFiles();
  }, []);

  useEffect(() => {
    localStorage.setItem('scti_file_categories', JSON.stringify(categories));
  }, [categories]);

  const fetchFiles = async () => {
    try {
      setLoading(true);
      const response = await api.get('/files');
      setFiles(response.data);

      const dbCats = Array.from(new Set(response.data.map((f: FileItem) => f.category))) as string[];
      setCategories((prev) => Array.from(new Set([...prev, ...dbCats])));
    } catch {
      toast.error('Erro ao carregar arquivos.');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setName('');
    setDescription('');
    setCategory(categories[0] || 'Documentação');
    setFavorite(false);
    setSelectedFile(null);
    setKeepExistingFile(true);
    setEditingFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleOpenCreateModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (file: FileItem) => {
    setEditingFile(file);
    setName(file.name);
    setDescription(file.description || '');
    setCategory(file.category);
    setFavorite(file.favorite);
    setSelectedFile(null);
    setKeepExistingFile(true);
    setIsModalOpen(true);
  };

  const handleSaveFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !category || (!editingFile && !selectedFile)) {
      toast.error('Preencha os campos obrigatórios e selecione um arquivo.');
      return;
    }

    try {
      setSubmitting(true);
      const formData = new FormData();
      formData.append('name', name.trim());
      formData.append('description', description.trim());
      formData.append('category', category);
      formData.append('favorite', String(favorite));

      if (selectedFile) {
        formData.append('file', selectedFile);
      }

      if (editingFile) {
        const response = await api.put(`/files/${editingFile.id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        setFiles(files.map((f) => (f.id === editingFile.id ? response.data : f)));
        toast.success('Arquivo atualizado com sucesso!');
      } else {
        const response = await api.post('/files', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        setFiles([response.data, ...files]);
        toast.success('Arquivo enviado com sucesso!');
      }

      setIsModalOpen(false);
      resetForm();
    } catch {
      toast.error('Erro ao salvar arquivo.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingFile) return;
    try {
      await api.delete(`/files/${deletingFile.id}`);
      setFiles(files.filter((f) => f.id !== deletingFile.id));
      setSelectedFileIds((prev) => prev.filter((id) => id !== deletingFile.id));
      toast.success('Arquivo removido com sucesso.');
    } catch {
      toast.error('Erro ao excluir arquivo.');
    } finally {
      setDeletingFile(null);
    }
  };

  const toggleFavorite = async (file: FileItem, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const response = await api.patch(`/files/${file.id}/favorite`);
      setFiles(files.map((f) => (f.id === file.id ? response.data : f)));
      if (viewingFile?.id === file.id) {
        setViewingFile(response.data);
      }
    } catch {
      toast.error('Erro ao atualizar favorito.');
    }
  };

  const handleAddCategory = () => {
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    if (categories.includes(trimmed)) {
      toast.error('Esta categoria já existe.');
      return;
    }
    setCategories([...categories, trimmed]);
    setNewCatName('');
    toast.success('Categoria adicionada.');
  };

  const handleRemoveCategory = (cat: string) => {
    if (files.some((f) => f.category === cat)) {
      toast.error('Não é possível remover uma categoria que possui arquivos vinculados.');
      return;
    }
    setCategories(categories.filter((c) => c !== cat));
    if (selectedCategory === cat) setSelectedCategory('Todas');
    toast.success('Categoria removida.');
  };

  const getDownloadUrl = (file: FileItem) => {
    const baseUrl = api.defaults.baseURL?.replace('/api', '') || 'http://localhost:3000';
    return `${baseUrl}/uploads/files/${file.filePath}?download=true&filename=${encodeURIComponent(
      file.fileName || file.name
    )}`;
  };

  const toggleSelectFile = (file: FileItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSelectedFileIds((prev) =>
      prev.includes(file.id) ? prev.filter((id) => id !== file.id) : [...prev, file.id]
    );
  };

  const handleExitSelectionMode = () => {
    setSelectionMode(false);
    setSelectedFileIds([]);
  };

  const handleCardClick = (file: FileItem, e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, [role="menuitem"], .no-row-click')) {
      return;
    }
    if (selectionMode) {
      toggleSelectFile(file);
      return;
    }
    setViewingFile(file);
  };

  const selectedShareableFiles = files
    .filter((f) => selectedFileIds.includes(f.id))
    .map((f) => ({
      id: f.id,
      name: f.fileName || f.name,
      fileSize: f.fileSize,
    }));

  const getFileIcon = (type: string) => {
    switch (type) {
      case 'PDF':
        return <FileText className="w-4 h-4 text-rose-500" />;
      case 'DOC':
        return <FileCode className="w-4 h-4 text-blue-500" />;
      case 'XLS':
        return <FileSpreadsheet className="w-4 h-4 text-emerald-500" />;
      case 'IMG':
        return <FileImage className="w-4 h-4 text-amber-500" />;
      case 'ZIP':
        return <FileArchive className="w-4 h-4 text-purple-500" />;
      default:
        return <FileIcon className="w-4 h-4 text-primary" />;
    }
  };

  const filteredFiles = files
    .filter((f) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        f.name.toLowerCase().includes(q) ||
        (f.description && f.description.toLowerCase().includes(q)) ||
        f.category.toLowerCase().includes(q) ||
        f.fileName.toLowerCase().includes(q);
      const matchesCategory = selectedCategory === 'Todas' || f.category === selectedCategory;
      const matchesFileType = selectedFileType === 'Todos' || f.fileType === selectedFileType;
      const matchesFavorite = !filterFavorite || f.favorite;
      return matchesSearch && matchesCategory && matchesFileType && matchesFavorite;
    })
    .sort((a, b) => Number(b.favorite) - Number(a.favorite));

  const hasActiveFilters =
    selectedCategory !== 'Todas' ||
    selectedFileType !== 'Todos' ||
    filterFavorite ||
    searchQuery.trim() !== '';

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-6xl mx-auto pb-20">
      {/* Header Padrão SCTI */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Repositório de Arquivos
          </h1>
          <p className="text-muted-foreground mt-2">
            Central de documentos técnicos, manuais, mídias e arquivos de apoio da TI.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={selectionMode ? 'secondary' : 'outline'}
            onClick={() => {
              if (selectionMode) {
                handleExitSelectionMode();
              } else {
                setSelectionMode(true);
              }
            }}
            className="gap-2"
          >
            {selectionMode ? (
              <>
                <X className="w-4 h-4" />
                Cancelar Seleção
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4" />
                Compartilhar Lote
              </>
            )}
          </Button>

          <Button
            variant="outline"
            onClick={() => setIsCategoryModalOpen(true)}
            className="gap-2"
          >
            <Settings2 className="w-4 h-4" />
            Categorias
          </Button>

          <Button onClick={handleOpenCreateModal} className="gap-2">
            <Plus className="w-4 h-4" />
            Novo Arquivo
          </Button>
        </div>
      </div>

      {/* Barra de Filtros Avançados Padrão SCTI */}
      <div className="flex flex-col gap-3 bg-card shadow-sm p-3 rounded-lg border">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nome, descrição, categoria ou nome do arquivo..."
              className="pl-9 w-full h-9 text-xs"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <Button
            variant={filterFavorite ? 'default' : 'outline'}
            size="sm"
            className={cn(
              'h-9 text-xs flex items-center gap-1.5 shrink-0',
              filterFavorite && 'bg-amber-500 hover:bg-amber-600 text-white border-amber-500'
            )}
            onClick={() => setFilterFavorite(!filterFavorite)}
          >
            <Star className={cn('w-3.5 h-3.5', filterFavorite && 'fill-current')} />
            <span className="hidden sm:inline">Favoritos</span>
          </Button>

          <Button
            variant={showAdvancedFilters ? 'secondary' : 'outline'}
            size="sm"
            className="h-9 text-xs flex items-center gap-2 shrink-0"
            onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
          >
            <Filter className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Filtros Avançados</span>
          </Button>
        </div>

        {showAdvancedFilters && (
          <div className="flex flex-wrap items-center gap-3 animate-in slide-in-from-top-2 pt-2 border-t border-border/50">
            <div className="w-full sm:w-52">
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Filtrar por Categoria" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Todas">Todas as Categorias</SelectItem>
                  {categories.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="w-full sm:w-44">
              <Select value={selectedFileType} onValueChange={setSelectedFileType}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Filtrar por Formato" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Todos">Todos os Formatos</SelectItem>
                  <SelectItem value="PDF">PDF</SelectItem>
                  <SelectItem value="DOC">Documento (DOC)</SelectItem>
                  <SelectItem value="XLS">Planilha (XLS)</SelectItem>
                  <SelectItem value="IMG">Imagem (IMG)</SelectItem>
                  <SelectItem value="ZIP">Compactado (ZIP)</SelectItem>
                  <SelectItem value="OUTRO">Outros</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {['Todas', ...categories].map((cat) => {
                const count =
                  cat === 'Todas'
                    ? files.length
                    : files.filter((f) => f.category === cat).length;
                return (
                  <Button
                    key={cat}
                    type="button"
                    variant={selectedCategory === cat ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setSelectedCategory(cat)}
                    className="h-7 px-2.5 text-[11px] gap-1.5"
                  >
                    {cat}
                    <span
                      className={cn(
                        'text-[10px] px-1.5 py-0.2 rounded-full font-mono',
                        selectedCategory === cat
                          ? 'bg-primary-foreground/20 text-primary-foreground'
                          : 'bg-muted text-muted-foreground'
                      )}
                    >
                      {count}
                    </span>
                  </Button>
                );
              })}
            </div>

            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSelectedCategory('Todas');
                  setSelectedFileType('Todos');
                  setFilterFavorite(false);
                  setSearchQuery('');
                }}
                className="h-8 text-xs text-muted-foreground hover:text-foreground ml-auto"
              >
                Limpar filtros
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Banner de Modo de Seleção em Lote */}
      {selectionMode && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3.5 rounded-lg bg-primary/5 border border-primary/20 animate-in fade-in duration-200">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm">
            <Share2 className="w-4 h-4 text-primary shrink-0" />
            <span>
              Modo de compartilhamento ativo: clique nos blocos para selecioná-los (
              <strong>{selectedFileIds.length}</strong> selecionado
              {selectedFileIds.length === 1 ? '' : 's'}).
            </span>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <Button
              size="sm"
              variant="outline"
              className="h-8 text-xs"
              onClick={() => {
                if (selectedFileIds.length === filteredFiles.length) {
                  setSelectedFileIds([]);
                } else {
                  setSelectedFileIds(filteredFiles.map((f) => f.id));
                }
              }}
            >
              {selectedFileIds.length > 0 && selectedFileIds.length === filteredFiles.length
                ? 'Desmarcar Todos'
                : 'Selecionar Todos'}
            </Button>
            {selectedFileIds.length > 0 && (
              <Button
                size="sm"
                className="h-8 text-xs gap-1.5"
                onClick={() => setIsShareModalOpen(true)}
              >
                <Share2 className="w-3.5 h-3.5" />
                Gerar Link ({selectedFileIds.length})
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Grid de Blocos Padrão SCTI (mantendo visualização em cards/blocos) */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
          <p className="text-sm">Carregando arquivos...</p>
        </div>
      ) : filteredFiles.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center bg-card rounded-lg border border-dashed">
          <div className="bg-muted p-3 rounded-full mb-3">
            <FolderOpen className="w-6 h-6 text-muted-foreground" />
          </div>
          <h3 className="text-base font-semibold text-foreground">
            Nenhum arquivo encontrado
          </h3>
          <p className="text-muted-foreground text-xs max-w-sm mt-1">
            Não encontramos documentos com os filtros atuais. Limpe a busca ou envie um novo arquivo.
          </p>
          {hasActiveFilters && (
            <Button
              variant="outline"
              size="sm"
              className="mt-4 text-xs"
              onClick={() => {
                setSelectedCategory('Todas');
                setSelectedFileType('Todos');
                setFilterFavorite(false);
                setSearchQuery('');
              }}
            >
              Limpar filtros
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredFiles.map((file) => {
            const isSelected = selectedFileIds.includes(file.id);

            return (
              <Card
                key={file.id}
                onClick={(e) => handleCardClick(file, e)}
                className={cn(
                  'group relative flex flex-col justify-between rounded-lg border bg-card text-card-foreground shadow-sm hover:shadow-md hover:border-primary/40 transition-all duration-200 cursor-pointer overflow-hidden',
                  file.favorite && !isSelected && 'border-amber-500/30',
                  isSelected && 'ring-2 ring-primary border-primary bg-primary/[0.02]'
                )}
              >
                <CardHeader className="p-4 pb-2 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="p-2 rounded-md bg-muted/60 border border-border/60 shrink-0">
                        {getFileIcon(file.fileType)}
                      </div>
                      <div className="min-w-0">
                        <CardTitle
                          className="text-base font-semibold leading-tight truncate group-hover:text-primary transition-colors"
                          title={file.name}
                        >
                          {file.name}
                        </CardTitle>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-normal">
                            {file.category}
                          </Badge>
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 font-mono">
                            {file.fileType}
                          </Badge>
                        </div>
                      </div>
                    </div>

                    {/* Ações no topo direito do bloco */}
                    <div className="flex items-center gap-0.5 shrink-0 no-row-click">
                      {selectionMode ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className={cn(
                            'h-8 w-8',
                            isSelected ? 'text-primary' : 'text-muted-foreground'
                          )}
                          onClick={(e) => toggleSelectFile(file, e)}
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </Button>
                      ) : (
                        <>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className={cn(
                              'h-8 w-8',
                              file.favorite
                                ? 'text-amber-500'
                                : 'text-muted-foreground/50 hover:text-amber-500'
                            )}
                            onClick={(e) => toggleFavorite(file, e)}
                            title={file.favorite ? 'Remover dos favoritos' : 'Fixar nos favoritos'}
                          >
                            <Star className={cn('w-4 h-4', file.favorite && 'fill-amber-500')} />
                          </Button>

                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                              >
                                <MoreVertical className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-44">
                              <DropdownMenuLabel>Ações</DropdownMenuLabel>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onClick={() => setViewingFile(file)}>
                                <Eye className="w-4 h-4 mr-2" />
                                Detalhes
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleOpenEditModal(file)}>
                                <Edit className="w-4 h-4 mr-2" />
                                Editar
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => {
                                  setSelectedFileIds([file.id]);
                                  setIsShareModalOpen(true);
                                }}
                              >
                                <Share2 className="w-4 h-4 mr-2" />
                                Compartilhar
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="text-destructive focus:text-destructive"
                                onClick={() => setDeletingFile(file)}
                              >
                                <Trash2 className="w-4 h-4 mr-2" />
                                Excluir
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </>
                      )}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="p-4 pt-1 pb-3 flex-1 flex flex-col justify-between space-y-3">
                  <p className="text-xs text-muted-foreground line-clamp-2 min-h-[2rem]">
                    {file.description || 'Nenhuma descrição informada para este documento.'}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <div className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground bg-muted/50 px-2 py-0.5 rounded border border-border/50 max-w-full">
                      <HardDrive className="w-3 h-3 text-primary shrink-0" />
                      <span className="truncate max-w-[160px]" title={file.fileName}>
                        {file.fileName}
                      </span>
                      {file.fileSize && (
                        <span className="font-mono text-[10px] text-foreground/80 shrink-0">
                          ({file.fileSize})
                        </span>
                      )}
                    </div>
                  </div>
                </CardContent>

                <CardFooter className="px-4 py-2.5 bg-muted/20 border-t flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground truncate">
                    <UserIcon className="w-3 h-3 shrink-0" />
                    <span className="truncate">{file.uploadedBy}</span>
                    <span>•</span>
                    <span className="shrink-0">
                      {new Date(file.createdAt).toLocaleDateString('pt-BR')}
                    </span>
                  </div>

                  <div className="no-row-click shrink-0">
                    {selectionMode ? (
                      <Button
                        type="button"
                        size="sm"
                        variant={isSelected ? 'default' : 'outline'}
                        className="h-7 text-xs px-2.5 gap-1.5"
                        onClick={(e) => toggleSelectFile(file, e)}
                      >
                        {isSelected ? (
                          <>
                            <CheckSquare className="w-3.5 h-3.5" />
                            Selecionado
                          </>
                        ) : (
                          <>
                            <Square className="w-3.5 h-3.5" />
                            Selecionar
                          </>
                        )}
                      </Button>
                    ) : (
                      <Button size="sm" className="h-7 text-xs px-2.5 gap-1.5" asChild>
                        <a href={getDownloadUrl(file)} target="_self" rel="noopener noreferrer">
                          <Download className="w-3.5 h-3.5" />
                          Baixar
                        </a>
                      </Button>
                    )}
                  </div>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      {/* Barra Flutuante de Compartilhamento em Lote */}
      {selectedFileIds.length > 0 && selectionMode && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-4 px-5 py-3 rounded-lg bg-card/95 backdrop-blur-md border border-primary/30 shadow-lg animate-in slide-in-from-bottom-5 duration-200">
          <div className="flex items-center gap-2.5">
            <Badge className="h-6 w-6 rounded-full flex items-center justify-center p-0 text-xs font-bold">
              {selectedFileIds.length}
            </Badge>
            <span className="text-sm font-medium text-foreground">
              {selectedFileIds.length === 1 ? 'arquivo selecionado' : 'arquivos selecionados'}
            </span>
          </div>

          <div className="h-5 w-px bg-border" />

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={() => setIsShareModalOpen(true)}
              className="gap-1.5 h-8 text-xs"
            >
              <Share2 className="w-3.5 h-3.5" />
              Compartilhar via FileKiwi
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={handleExitSelectionMode}
              className="h-8 text-xs text-muted-foreground hover:text-foreground"
            >
              Cancelar
            </Button>
          </div>
        </div>
      )}

      {/* Modal de Detalhes Padrão SCTI (DetailsModal) */}
      {viewingFile && (
        <DetailsModal
          open={!!viewingFile}
          onOpenChange={(open) => !open && setViewingFile(null)}
          title={viewingFile.name}
          badges={[
            { label: viewingFile.category, variant: 'secondary' },
            { label: viewingFile.fileType, variant: 'outline' },
            ...(viewingFile.favorite
              ? [
                  {
                    label: 'Favorito',
                    variant: 'default' as const,
                    className: 'bg-amber-500 hover:bg-amber-500 text-white',
                  },
                ]
              : []),
          ]}
          fields={[
            { label: 'Categoria', value: viewingFile.category },
            { label: 'Formato', value: viewingFile.fileType },
            { label: 'Tamanho', value: viewingFile.fileSize || 'N/A' },
            { label: 'Nome do Arquivo', value: viewingFile.fileName },
            {
              label: 'Enviado por',
              value: (
                <span className="inline-flex items-center gap-1.5">
                  <UserIcon className="w-3.5 h-3.5 text-muted-foreground" />
                  {viewingFile.uploadedBy}
                </span>
              ),
            },
            {
              label: 'Data de Envio',
              value: (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                  {new Date(viewingFile.createdAt).toLocaleDateString('pt-BR')}
                </span>
              ),
            },
          ]}
          description={viewingFile.description}
          attachment={{
            name: viewingFile.fileName,
            url: getDownloadUrl(viewingFile),
            type: `${viewingFile.fileType} • ${viewingFile.fileSize}`,
            actionLabel: 'Baixar Arquivo',
          }}
        />
      )}

      {/* Modal de Cadastro e Edição Padrão SCTI */}
      <Dialog
        open={isModalOpen}
        onOpenChange={(open) => {
          setIsModalOpen(open);
          if (!open) resetForm();
        }}
      >
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader className="border-b pb-3">
            <DialogTitle>
              {editingFile ? 'Editar Arquivo' : 'Novo Arquivo'}
            </DialogTitle>
            <DialogDescription>
              {editingFile
                ? 'Atualize os dados do documento ou substitua o arquivo anexado.'
                : 'Envie um novo documento, manual ou arquivo de apoio para o repositório.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveFile} className="space-y-4 pt-2">
            {/* Upload de Anexo seguindo a Regra 2 do DECISOES.md */}
            <div className="space-y-2">
              <Label>Arquivo {!editingFile && '*'}</Label>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  if (file) {
                    setSelectedFile(file);
                    setKeepExistingFile(false);
                    if (!name) {
                      setName(file.name.split('.').slice(0, -1).join('.') || file.name);
                    }
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                className="w-full justify-center gap-2"
                onClick={() => fileInputRef.current?.click()}
              >
                <Paperclip className="w-4 h-4" />
                Selecionar Arquivo
              </Button>

              {selectedFile ? (
                <div className="w-full bg-muted/30 border rounded-md p-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 text-primary shrink-0" />
                    <span className="text-xs font-medium truncate">
                      {selectedFile.name}
                    </span>
                    <span className="text-[10px] text-muted-foreground font-mono shrink-0">
                      ({(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10 shrink-0"
                    onClick={() => {
                      setSelectedFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              ) : editingFile?.fileName && keepExistingFile ? (
                <div className="w-full bg-muted/30 border rounded-md p-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 text-primary shrink-0" />
                    <span className="text-xs font-medium truncate">
                      {editingFile.fileName}
                    </span>
                    {editingFile.fileSize && (
                      <span className="text-[10px] text-muted-foreground font-mono shrink-0">
                        ({editingFile.fileSize})
                      </span>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10 shrink-0"
                    onClick={() => setKeepExistingFile(false)}
                    title="Substituir arquivo"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              ) : null}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="file-name">Título de Exibição *</Label>
                <Input
                  id="file-name"
                  placeholder="Ex: Manual de Configuração VPN"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label>Categoria *</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="file-description">Descrição ou Resumo</Label>
              <Textarea
                id="file-description"
                placeholder="Descreva brevemente o conteúdo deste arquivo..."
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            {/* Card de Favorito padronizado com tokens semânticos (Regra 3 DECISOES.md) */}
            <div
              onClick={() => setFavorite(!favorite)}
              className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border border-border cursor-pointer select-none"
            >
              <div className="flex items-center gap-3">
                <Star
                  className={cn(
                    'w-4 h-4',
                    favorite ? 'text-amber-500 fill-amber-500' : 'text-muted-foreground'
                  )}
                />
                <div>
                  <p className="text-sm font-semibold text-foreground leading-none">
                    Fixar nos Favoritos
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Destaca este arquivo no topo da listagem
                  </p>
                </div>
              </div>
              <Checkbox
                checked={favorite}
                onCheckedChange={(checked) => setFavorite(Boolean(checked))}
                onClick={(e) => e.stopPropagation()}
              />
            </div>

            <DialogFooter className="pt-4 border-t mt-2 flex flex-row justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsModalOpen(false)}
                disabled={submitting}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={submitting || (!editingFile && !selectedFile)}
                className="gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingFile ? 'Salvar Alterações' : 'Enviar Arquivo'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal de Gestão de Categorias Padrão SCTI */}
      <Dialog open={isCategoryModalOpen} onOpenChange={setIsCategoryModalOpen}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader className="border-b pb-3">
            <DialogTitle className="flex items-center gap-2">
              <Settings2 className="w-5 h-5 text-primary" />
              Categorias de Arquivos
            </DialogTitle>
            <DialogDescription>
              Adicione ou remova categorias utilizadas para organizar os documentos.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <div className="flex gap-2">
              <Input
                placeholder="Nova categoria..."
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCategory();
                  }
                }}
              />
              <Button type="button" onClick={handleAddCategory} className="shrink-0 gap-1.5">
                <Plus className="w-4 h-4" />
                Adicionar
              </Button>
            </div>

            <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
              {categories.map((cat) => (
                <div
                  key={cat}
                  className="flex items-center justify-between px-3 py-2 rounded-md bg-muted/30 border text-sm"
                >
                  <div className="flex items-center gap-2">
                    <FolderOpen className="w-4 h-4 text-primary" />
                    <span className="font-medium">{cat}</span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    onClick={() => handleRemoveCategory(cat)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <DialogFooter className="pt-4 border-t mt-2 flex flex-row justify-end gap-3">
            <Button variant="outline" onClick={() => setIsCategoryModalOpen(false)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de Confirmação de Exclusão */}
      <Dialog
        open={!!deletingFile}
        onOpenChange={(open) => !open && setDeletingFile(null)}
      >
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader className="border-b pb-3">
            <DialogTitle>Excluir Arquivo</DialogTitle>
            <DialogDescription>
              Tem certeza que deseja excluir o arquivo{' '}
              <strong>{deletingFile?.name}</strong>? Esta ação removerá o registro e o documento
              do servidor permanentemente.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="pt-4 border-t mt-2 flex flex-row justify-end gap-3">
            <Button variant="outline" onClick={() => setDeletingFile(null)}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={handleConfirmDelete}>
              Excluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Compartilhamento via FileKiwi */}
      <ShareModal
        open={isShareModalOpen}
        onOpenChange={setIsShareModalOpen}
        type="files"
        items={selectedShareableFiles}
        onSuccess={handleExitSelectionMode}
      />
    </div>
  );
};
