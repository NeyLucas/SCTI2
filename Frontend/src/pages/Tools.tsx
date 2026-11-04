import React, { useState, useEffect, useRef } from 'react';
import {
  Wrench,
  Plus,
  Search,
  Download,
  Trash2,
  ExternalLink,
  HardDrive,
  Star,
  Shield,
  Terminal,
  Cpu,
  Globe,
  Database,
  Loader2,
  Edit,
  Settings2,
  Upload,
  Link2,
  Share2,
  CheckSquare,
  Square,
  X,
  Filter,
  MoreVertical,
  Eye,
  Paperclip,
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

interface ToolItem {
  id: string;
  name: string;
  description: string | null;
  category: string;
  version: string | null;
  externalUrl: string | null;
  filePath: string | null;
  fileName: string | null;
  fileSize: string | null;
  favorite: boolean;
  uploadedBy: string;
  createdAt: string;
}

const DEFAULT_CATEGORIES = ['Automação', 'Segurança', 'Sistema', 'Rede', 'Banco de Dados', 'Utilitários'];

export const Tools: React.FC = () => {
  const [tools, setTools] = useState<ToolItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todas');
  const [filterFavorite, setFilterFavorite] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Modais e estados de edição/visualização
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingTool, setEditingTool] = useState<ToolItem | null>(null);
  const [viewingTool, setViewingTool] = useState<ToolItem | null>(null);
  const [deletingTool, setDeletingTool] = useState<ToolItem | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Categorias dinâmicas
  const [categories, setCategories] = useState<string[]>(() => {
    const saved = localStorage.getItem('scti_tool_categories');
    return saved ? JSON.parse(saved) : DEFAULT_CATEGORIES;
  });
  const [newCatName, setNewCatName] = useState('');

  // Form states
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Utilitários');
  const [version, setVersion] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [favorite, setFavorite] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [keepExistingFile, setKeepExistingFile] = useState(true);
  const [uploadType, setUploadType] = useState<'file' | 'url'>('file');

  // Seleção em lote para compartilhamento via FileKiwi
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedToolIds, setSelectedToolIds] = useState<string[]>([]);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchTools();
  }, []);

  useEffect(() => {
    localStorage.setItem('scti_tool_categories', JSON.stringify(categories));
  }, [categories]);

  const fetchTools = async () => {
    try {
      setLoading(true);
      const response = await api.get('/tools');
      setTools(response.data);

      const dbCats = Array.from(new Set(response.data.map((t: ToolItem) => t.category))) as string[];
      setCategories((prev) => Array.from(new Set([...prev, ...dbCats])));
    } catch {
      toast.error('Erro ao carregar ferramentas.');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setName('');
    setDescription('');
    setCategory(categories[0] || 'Utilitários');
    setVersion('');
    setExternalUrl('');
    setFavorite(false);
    setSelectedFile(null);
    setKeepExistingFile(true);
    setEditingTool(null);
    setUploadType('file');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleOpenCreateModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (tool: ToolItem) => {
    setEditingTool(tool);
    setName(tool.name);
    setDescription(tool.description || '');
    setCategory(tool.category);
    setVersion(tool.version || '');
    setExternalUrl(tool.externalUrl || '');
    setFavorite(tool.favorite);
    setSelectedFile(null);
    setKeepExistingFile(Boolean(tool.filePath));
    setUploadType(tool.externalUrl && !tool.filePath ? 'url' : 'file');
    setIsModalOpen(true);
  };

  const handleSaveTool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !category) {
      toast.error('Preencha os campos obrigatórios.');
      return;
    }

    try {
      setSubmitting(true);
      const formData = new FormData();
      formData.append('name', name.trim());
      formData.append('description', description.trim());
      formData.append('category', category);
      formData.append('version', version.trim());
      formData.append('favorite', String(favorite));

      if (uploadType === 'url') {
        formData.append('externalUrl', externalUrl.trim());
      } else {
        formData.append('externalUrl', '');
        if (selectedFile) {
          formData.append('file', selectedFile);
        }
      }

      if (editingTool) {
        const response = await api.put(`/tools/${editingTool.id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        setTools(tools.map((t) => (t.id === editingTool.id ? response.data : t)));
        toast.success('Ferramenta atualizada com sucesso!');
      } else {
        const response = await api.post('/tools', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        setTools([response.data, ...tools]);
        toast.success('Ferramenta adicionada com sucesso!');
      }

      setIsModalOpen(false);
      resetForm();
    } catch {
      toast.error('Erro ao salvar ferramenta.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTool) return;
    try {
      await api.delete(`/tools/${deletingTool.id}`);
      setTools(tools.filter((t) => t.id !== deletingTool.id));
      setSelectedToolIds((prev) => prev.filter((id) => id !== deletingTool.id));
      toast.success('Ferramenta removida com sucesso.');
    } catch {
      toast.error('Erro ao excluir ferramenta.');
    } finally {
      setDeletingTool(null);
    }
  };

  const toggleFavorite = async (tool: ToolItem, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const response = await api.patch(`/tools/${tool.id}/favorite`);
      setTools(tools.map((t) => (t.id === tool.id ? response.data : t)));
      if (viewingTool?.id === tool.id) {
        setViewingTool(response.data);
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
    if (tools.some((t) => t.category === cat)) {
      toast.error('Não é possível remover uma categoria que possui ferramentas vinculadas.');
      return;
    }
    setCategories(categories.filter((c) => c !== cat));
    if (selectedCategory === cat) setSelectedCategory('Todas');
    toast.success('Categoria removida.');
  };

  const getDownloadUrl = (tool: ToolItem) => {
    if (tool.filePath) {
      const baseUrl = api.defaults.baseURL?.replace('/api', '') || 'http://localhost:3000';
      return `${baseUrl}/uploads/tools/${tool.filePath}?download=true&filename=${encodeURIComponent(
        tool.fileName || tool.name
      )}`;
    }
    return tool.externalUrl || '#';
  };

  const toggleSelectTool = (tool: ToolItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!tool.filePath) {
      toast.error('Apenas ferramentas com arquivo local podem ser enviadas via FileKiwi.');
      return;
    }
    setSelectedToolIds((prev) =>
      prev.includes(tool.id) ? prev.filter((id) => id !== tool.id) : [...prev, tool.id]
    );
  };

  const handleExitSelectionMode = () => {
    setSelectionMode(false);
    setSelectedToolIds([]);
  };

  const handleCardClick = (tool: ToolItem, e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, [role="menuitem"], .no-row-click')) {
      return;
    }
    if (selectionMode) {
      toggleSelectTool(tool);
      return;
    }
    setViewingTool(tool);
  };

  const selectedShareableTools = tools
    .filter((t) => selectedToolIds.includes(t.id) && t.filePath)
    .map((t) => ({
      id: t.id,
      name: t.fileName || t.name,
      fileSize: t.fileSize,
    }));

  const getCategoryIcon = (cat: string) => {
    switch (cat) {
      case 'Automação':
        return <Terminal className="w-4 h-4 text-amber-500" />;
      case 'Segurança':
        return <Shield className="w-4 h-4 text-rose-500" />;
      case 'Sistema':
        return <Cpu className="w-4 h-4 text-blue-500" />;
      case 'Rede':
        return <Globe className="w-4 h-4 text-emerald-500" />;
      case 'Banco de Dados':
        return <Database className="w-4 h-4 text-purple-500" />;
      default:
        return <Wrench className="w-4 h-4 text-primary" />;
    }
  };

  const filteredTools = tools
    .filter((t) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        t.name.toLowerCase().includes(q) ||
        (t.description && t.description.toLowerCase().includes(q)) ||
        t.category.toLowerCase().includes(q) ||
        (t.version && t.version.toLowerCase().includes(q));
      const matchesCategory = selectedCategory === 'Todas' || t.category === selectedCategory;
      const matchesFavorite = !filterFavorite || t.favorite;
      return matchesSearch && matchesCategory && matchesFavorite;
    })
    .sort((a, b) => Number(b.favorite) - Number(a.favorite));

  const hasActiveFilters =
    selectedCategory !== 'Todas' || filterFavorite || searchQuery.trim() !== '';

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-6xl mx-auto pb-20">
      {/* Header Padrão SCTI */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Ferramentas e Utilitários
          </h1>
          <p className="text-muted-foreground mt-2">
            Repositório central de softwares, scripts de automação e utilitários da equipe de TI.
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
            Nova Ferramenta
          </Button>
        </div>
      </div>

      {/* Barra de Filtros Avançados Padrão SCTI */}
      <div className="flex flex-col gap-3 bg-card shadow-sm p-3 rounded-lg border">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nome, descrição, categoria ou versão..."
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
            <div className="w-full sm:w-56">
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

            <div className="flex flex-wrap items-center gap-1.5">
              {['Todas', ...categories].map((cat) => {
                const count =
                  cat === 'Todas'
                    ? tools.length
                    : tools.filter((t) => t.category === cat).length;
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
              Modo de compartilhamento ativo: clique nos blocos com arquivo local para selecioná-los (
              <strong>{selectedToolIds.length}</strong> selecionado
              {selectedToolIds.length === 1 ? '' : 's'}).
            </span>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <Button
              size="sm"
              variant="outline"
              className="h-8 text-xs"
              onClick={() => {
                const allLocalIds = filteredTools.filter((t) => t.filePath).map((t) => t.id);
                if (selectedToolIds.length === allLocalIds.length) {
                  setSelectedToolIds([]);
                } else {
                  setSelectedToolIds(allLocalIds);
                }
              }}
            >
              {selectedToolIds.length > 0 &&
              selectedToolIds.length === filteredTools.filter((t) => t.filePath).length
                ? 'Desmarcar Todos'
                : 'Selecionar Todos Locais'}
            </Button>
            {selectedToolIds.length > 0 && (
              <Button
                size="sm"
                className="h-8 text-xs gap-1.5"
                onClick={() => setIsShareModalOpen(true)}
              >
                <Share2 className="w-3.5 h-3.5" />
                Gerar Link ({selectedToolIds.length})
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Grid de Blocos Padrão SCTI (mantendo visualização em cards/blocos) */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
          <p className="text-sm">Carregando ferramentas...</p>
        </div>
      ) : filteredTools.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center bg-card rounded-lg border border-dashed">
          <div className="bg-muted p-3 rounded-full mb-3">
            <Wrench className="w-6 h-6 text-muted-foreground" />
          </div>
          <h3 className="text-base font-semibold text-foreground">
            Nenhuma ferramenta encontrada
          </h3>
          <p className="text-muted-foreground text-xs max-w-sm mt-1">
            Não encontramos ferramentas com os filtros atuais. Limpe a busca ou cadastre um novo utilitário.
          </p>
          {hasActiveFilters && (
            <Button
              variant="outline"
              size="sm"
              className="mt-4 text-xs"
              onClick={() => {
                setSelectedCategory('Todas');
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
          {filteredTools.map((tool) => {
            const isSelected = selectedToolIds.includes(tool.id);
            const canSelect = Boolean(tool.filePath);

            return (
              <Card
                key={tool.id}
                onClick={(e) => handleCardClick(tool, e)}
                className={cn(
                  'group relative flex flex-col justify-between rounded-lg border bg-card text-card-foreground shadow-sm hover:shadow-md hover:border-primary/40 transition-all duration-200 cursor-pointer overflow-hidden',
                  tool.favorite && !isSelected && 'border-amber-500/30',
                  isSelected && 'ring-2 ring-primary border-primary bg-primary/[0.02]',
                  selectionMode && !canSelect && 'opacity-60 cursor-not-allowed'
                )}
              >
                <CardHeader className="p-4 pb-2 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="p-2 rounded-md bg-muted/60 border border-border/60 shrink-0">
                        {getCategoryIcon(tool.category)}
                      </div>
                      <div className="min-w-0">
                        <CardTitle
                          className="text-base font-semibold leading-tight truncate group-hover:text-primary transition-colors"
                          title={tool.name}
                        >
                          {tool.name}
                        </CardTitle>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-normal">
                            {tool.category}
                          </Badge>
                          {tool.version && (
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 font-mono">
                              v{tool.version}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Ações no topo direito do bloco */}
                    <div className="flex items-center gap-0.5 shrink-0 no-row-click">
                      {selectionMode ? (
                        canSelect ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className={cn('h-8 w-8', isSelected ? 'text-primary' : 'text-muted-foreground')}
                            onClick={(e) => toggleSelectTool(tool, e)}
                          >
                            {isSelected ? (
                              <CheckSquare className="w-4 h-4" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </Button>
                        ) : (
                          <Badge variant="outline" className="text-[10px] text-muted-foreground">
                            Link Externo
                          </Badge>
                        )
                      ) : (
                        <>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className={cn(
                              'h-8 w-8',
                              tool.favorite
                                ? 'text-amber-500'
                                : 'text-muted-foreground/50 hover:text-amber-500'
                            )}
                            onClick={(e) => toggleFavorite(tool, e)}
                            title={tool.favorite ? 'Remover dos favoritos' : 'Fixar nos favoritos'}
                          >
                            <Star className={cn('w-4 h-4', tool.favorite && 'fill-amber-500')} />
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
                              <DropdownMenuItem onClick={() => setViewingTool(tool)}>
                                <Eye className="w-4 h-4 mr-2" />
                                Detalhes
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleOpenEditModal(tool)}>
                                <Edit className="w-4 h-4 mr-2" />
                                Editar
                              </DropdownMenuItem>
                              {tool.filePath && (
                                <DropdownMenuItem
                                  onClick={() => {
                                    setSelectedToolIds([tool.id]);
                                    setIsShareModalOpen(true);
                                  }}
                                >
                                  <Share2 className="w-4 h-4 mr-2" />
                                  Compartilhar
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="text-destructive focus:text-destructive"
                                onClick={() => setDeletingTool(tool)}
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
                    {tool.description || 'Nenhuma descrição informada para este utilitário.'}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {tool.filePath ? (
                      <div className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground bg-muted/50 px-2 py-0.5 rounded border border-border/50 max-w-full">
                        <HardDrive className="w-3 h-3 text-primary shrink-0" />
                        <span className="truncate max-w-[160px]">{tool.fileName || 'Arquivo local'}</span>
                        {tool.fileSize && (
                          <span className="font-mono text-[10px] text-foreground/80 shrink-0">
                            ({tool.fileSize})
                          </span>
                        )}
                      </div>
                    ) : tool.externalUrl ? (
                      <div className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground bg-muted/50 px-2 py-0.5 rounded border border-border/50 max-w-full">
                        <Link2 className="w-3 h-3 text-primary shrink-0" />
                        <span className="truncate max-w-[200px]">{tool.externalUrl}</span>
                      </div>
                    ) : null}
                  </div>
                </CardContent>

                <CardFooter className="px-4 py-2.5 bg-muted/20 border-t flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground truncate">
                    <UserIcon className="w-3 h-3 shrink-0" />
                    <span className="truncate">{tool.uploadedBy}</span>
                    <span>•</span>
                    <span className="shrink-0">
                      {new Date(tool.createdAt).toLocaleDateString('pt-BR')}
                    </span>
                  </div>

                  <div className="no-row-click shrink-0">
                    {selectionMode ? (
                      <Button
                        type="button"
                        size="sm"
                        variant={isSelected ? 'default' : 'outline'}
                        disabled={!canSelect}
                        className="h-7 text-xs px-2.5 gap-1.5"
                        onClick={(e) => toggleSelectTool(tool, e)}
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
                      <Button
                        size="sm"
                        variant={tool.filePath ? 'default' : 'outline'}
                        className="h-7 text-xs px-2.5 gap-1.5"
                        asChild
                      >
                        <a
                          href={getDownloadUrl(tool)}
                          target={tool.filePath ? '_self' : '_blank'}
                          rel="noopener noreferrer"
                        >
                          {tool.filePath ? (
                            <>
                              <Download className="w-3.5 h-3.5" />
                              Baixar
                            </>
                          ) : (
                            <>
                              <ExternalLink className="w-3.5 h-3.5" />
                              Acessar
                            </>
                          )}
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
      {selectedToolIds.length > 0 && selectionMode && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-4 px-5 py-3 rounded-lg bg-card/95 backdrop-blur-md border border-primary/30 shadow-lg animate-in slide-in-from-bottom-5 duration-200">
          <div className="flex items-center gap-2.5">
            <Badge className="h-6 w-6 rounded-full flex items-center justify-center p-0 text-xs font-bold">
              {selectedToolIds.length}
            </Badge>
            <span className="text-sm font-medium text-foreground">
              {selectedToolIds.length === 1
                ? 'ferramenta selecionada'
                : 'ferramentas selecionadas'}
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
      {viewingTool && (
        <DetailsModal
          open={!!viewingTool}
          onOpenChange={(open) => !open && setViewingTool(null)}
          title={viewingTool.name}
          badges={[
            { label: viewingTool.category, variant: 'secondary' },
            ...(viewingTool.version
              ? [{ label: `v${viewingTool.version}`, variant: 'outline' as const }]
              : []),
            ...(viewingTool.favorite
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
            { label: 'Categoria', value: viewingTool.category },
            { label: 'Versão', value: viewingTool.version ? `v${viewingTool.version}` : 'Não informada' },
            {
              label: 'Tipo de Recurso',
              value: viewingTool.filePath ? 'Arquivo Hospedado Localmente' : 'Link Externo',
            },
            { label: 'Tamanho', value: viewingTool.fileSize || 'N/A' },
            {
              label: 'Adicionado por',
              value: (
                <span className="inline-flex items-center gap-1.5">
                  <UserIcon className="w-3.5 h-3.5 text-muted-foreground" />
                  {viewingTool.uploadedBy}
                </span>
              ),
            },
            {
              label: 'Data de Cadastro',
              value: (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                  {new Date(viewingTool.createdAt).toLocaleDateString('pt-BR')}
                </span>
              ),
            },
          ]}
          description={viewingTool.description}
          attachment={
            viewingTool.filePath
              ? {
                  name: viewingTool.fileName || viewingTool.name,
                  url: getDownloadUrl(viewingTool),
                  type: viewingTool.fileSize ? `Tamanho: ${viewingTool.fileSize}` : 'Utilitário Local',
                  actionLabel: 'Baixar Ferramenta',
                }
              : viewingTool.externalUrl
              ? {
                  name: viewingTool.externalUrl,
                  url: viewingTool.externalUrl,
                  type: 'URL Externa',
                  actionLabel: 'Acessar Link Externo',
                }
              : null
          }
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
              {editingTool ? 'Editar Ferramenta' : 'Nova Ferramenta'}
            </DialogTitle>
            <DialogDescription>
              {editingTool
                ? 'Atualize as informações ou substitua o arquivo da ferramenta.'
                : 'Cadastre um novo utilitário, instalador ou link útil para a equipe.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveTool} className="space-y-4 pt-2">
            <div className="space-y-2">
              <Label htmlFor="tool-name">Nome da Ferramenta *</Label>
              <Input
                id="tool-name"
                placeholder="Ex: AnyDesk, PuTTY, Script de Backup..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

              <div className="space-y-2">
                <Label htmlFor="tool-version">Versão</Label>
                <Input
                  id="tool-version"
                  placeholder="Ex: 2.4.1"
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="tool-description">Descrição e Instruções</Label>
              <Textarea
                id="tool-description"
                placeholder="Descreva a finalidade da ferramenta ou parâmetros de uso..."
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            {/* Seletor de Origem: Arquivo Local vs Link Externo */}
            <div className="space-y-2">
              <Label>Origem do Recurso</Label>
              <div className="grid grid-cols-2 gap-1 p-1 bg-muted rounded-md border">
                <Button
                  type="button"
                  size="sm"
                  variant={uploadType === 'file' ? 'default' : 'ghost'}
                  className="h-8 text-xs gap-1.5"
                  onClick={() => setUploadType('file')}
                >
                  <Upload className="w-3.5 h-3.5" />
                  Arquivo Local
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={uploadType === 'url' ? 'default' : 'ghost'}
                  className="h-8 text-xs gap-1.5"
                  onClick={() => setUploadType('url')}
                >
                  <Link2 className="w-3.5 h-3.5" />
                  Link Externo
                </Button>
              </div>

              {uploadType === 'file' ? (
                <div className="space-y-2 pt-1">
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      if (file) {
                        setSelectedFile(file);
                        setKeepExistingFile(false);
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
                        <HardDrive className="w-4 h-4 text-primary shrink-0" />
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
                  ) : editingTool?.fileName && keepExistingFile ? (
                    <div className="w-full bg-muted/30 border rounded-md p-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <HardDrive className="w-4 h-4 text-primary shrink-0" />
                        <span className="text-xs font-medium truncate">
                          {editingTool.fileName}
                        </span>
                        {editingTool.fileSize && (
                          <span className="text-[10px] text-muted-foreground font-mono shrink-0">
                            ({editingTool.fileSize})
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
              ) : (
                <div className="space-y-1.5 pt-1">
                  <Input
                    placeholder="https://exemplo.com/download-ferramenta"
                    value={externalUrl}
                    onChange={(e) => setExternalUrl(e.target.value)}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Informe o endereço completo (incluindo https://) para acesso ou download externo.
                  </p>
                </div>
              )}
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
                    Destaca esta ferramenta no topo da listagem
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
              <Button type="submit" disabled={submitting} className="gap-2">
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingTool ? 'Salvar Alterações' : 'Cadastrar Ferramenta'}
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
              Categorias de Ferramentas
            </DialogTitle>
            <DialogDescription>
              Adicione ou remova categorias utilizadas para organizar os utilitários.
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
                    {getCategoryIcon(cat)}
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
        open={!!deletingTool}
        onOpenChange={(open) => !open && setDeletingTool(null)}
      >
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader className="border-b pb-3">
            <DialogTitle>Excluir Ferramenta</DialogTitle>
            <DialogDescription>
              Tem certeza que deseja excluir a ferramenta{' '}
              <strong>{deletingTool?.name}</strong>? Esta ação removerá o registro e o arquivo
              associado permanentemente.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="pt-4 border-t mt-2 flex flex-row justify-end gap-3">
            <Button variant="outline" onClick={() => setDeletingTool(null)}>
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
        type="tools"
        items={selectedShareableTools}
        onSuccess={handleExitSelectionMode}
      />
    </div>
  );
};
