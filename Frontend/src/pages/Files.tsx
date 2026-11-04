import React, { useState, useRef, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { atomicCache } from '@/lib/cacheUtils';
import { 
  Plus, Search, FileText, Download, Trash2, Edit3, 
  UploadCloud, X, FolderOpen, FileCode, Image as ImageIcon, 
  FileArchive, FileCheck, Star, Sparkles, Filter, Share2 
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";

import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ShareModal } from "@/components/common/ShareModal";
import { fileService, SharedFile } from "@/services/fileService";
import { shareService, FileKiwiShareResult } from "@/services/shareService";
import { useSettings } from "@/contexts/SettingsContext";
import { getFileUrl, downloadFile } from "@/lib/utils";

function getFileIcon(fileType: string) {
  switch (fileType) {
    case 'pdf':
      return <FileText className="w-4.5 h-4.5 text-rose-500" />;
    case 'script':
      return <FileCode className="w-4.5 h-4.5 text-amber-500" />;
    case 'image':
      return <ImageIcon className="w-4.5 h-4.5 text-blue-500" />;
    case 'archive':
      return <FileArchive className="w-4.5 h-4.5 text-purple-500" />;
    case 'diagram':
      return <FileCheck className="w-4.5 h-4.5 text-emerald-500" />;
    default:
      return <FileText className="w-4.5 h-4.5 text-primary" />;
  }
}

export function Files() {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { uploadLimitMb } = useSettings();

  // Filters
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [favoriteOnly, setFavoriteOnly] = useState(false);

  // Dialogs
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [fileToEdit, setFileToEdit] = useState<SharedFile | null>(null);
  const [fileToDelete, setFileToDelete] = useState<string | null>(null);

  // Batch Selection & FileKiwi Share State
  const [isSelectionMode, setIsSelectionMode] = useState(false);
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

  // Query: Files (Chave estática para sincronização atômica instantânea)
  const { data: files = [], isLoading } = useQuery({
    queryKey: ['shared-files'],
    queryFn: () => fileService.getFiles(),
  });

  // Query: Categories
  const { data: categories = [] } = useQuery({
    queryKey: ['shared-files-categories'],
    queryFn: () => fileService.getCategories(),
  });

  // Filtro no cliente para resposta instantânea na interface
  const filteredFiles = useMemo(() => {
    return files.filter((file) => {
      const matchesSearch = !search ||
        file.name.toLowerCase().includes(search.toLowerCase()) ||
        (file.originalName && file.originalName.toLowerCase().includes(search.toLowerCase())) ||
        (file.description && file.description.toLowerCase().includes(search.toLowerCase())) ||
        (file.category?.name && file.category.name.toLowerCase().includes(search.toLowerCase()));
      const matchesCategory = selectedCategory === 'ALL' || file.categoryId === selectedCategory;
      const matchesType = selectedType === 'ALL' || file.fileType === selectedType;
      const matchesFavorite = !favoriteOnly || file.isFavorite;
      return matchesSearch && matchesCategory && matchesType && matchesFavorite;
    });
  }, [files, search, selectedCategory, selectedType, favoriteOnly]);

  // Mutations
  const uploadMutation = useMutation({
    mutationFn: fileService.createFile,
    onSuccess: (newFile) => {
      atomicCache.addItem(queryClient, ['shared-files'], newFile);
      queryClient.invalidateQueries({ queryKey: ['shared-files-categories'] });
      toast.success('Arquivo enviado com sucesso!');
      handleCloseUpload();
    },
    onError: (err: any) => toast.error(err.response?.data?.error || 'Erro ao enviar arquivo.'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => fileService.updateFile(id, data),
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
    },
    onError: () => toast.error('Erro ao alternar favorito.'),
  });

  const handleOpenUpload = () => {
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
    setIsUploadOpen(false);
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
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

  const handleUploadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.error('Selecione um arquivo para enviar.');
      return;
    }

    

    const formData = new FormData();
    formData.append('file', selectedFile);
    if (formName.trim()) formData.append('name', formName.trim());
    if (!isCustomCategory && formCategoryId) formData.append('categoryId', formCategoryId);
    if (isCustomCategory && customCategoryInput.trim()) formData.append('categoryName', customCategoryInput.trim());
    if (formDescription.trim()) formData.append('description', formDescription.trim());
    formData.append('isFavorite', String(formIsFavorite));

    uploadMutation.mutate(formData);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileToEdit) return;

    

    updateMutation.mutate({
      id: fileToEdit.id,
      data: {
        name: formName.trim() || fileToEdit.name,
        categoryId: !isCustomCategory ? formCategoryId : undefined,
        categoryName: isCustomCategory ? customCategoryInput.trim() : undefined,
        description: formDescription.trim() || undefined,
        isFavorite: formIsFavorite,
      }
    });
  };

  const handleDownload = (fileUrl: string, originalName?: string | null) => {
    downloadFile(fileUrl, originalName);
  };

  const handleToggleSelectFile = (id: string) => {
    setSelectedFileIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllFiles = () => {
    if (selectedFileIds.length === filteredFiles.length) {
      setSelectedFileIds([]);
    } else {
      setSelectedFileIds(filteredFiles.map(f => f.id));
    }
  };

  const handleCancelSelection = () => {
    setIsSelectionMode(false);
    setSelectedFileIds([]);
  };

  const handleGenerateShareLink = async () => {
    if (selectedFileIds.length === 0) return;
    setIsShareModalOpen(true);
    setIsSharing(true);
    setShareResult(null);

    try {
      const items = selectedFileIds.map(id => ({ id, type: 'FILE' as const }));
      const result = await shareService.shareViaFileKiwi(items, 'Arquivos SCTI');
      setShareResult(result);
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Erro ao gerar link de compartilhamento.');
      setIsShareModalOpen(false);
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <FolderOpen className="w-8 h-8 text-primary" />
            Repositório de Arquivos
          </h1>
          <p className="text-muted-foreground mt-1">
            Armazenamento compartilhado para drivers, diagramas, scripts, ISOs e documentações operacionais.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto shrink-0">
          {!isSelectionMode ? (
            <>
              <Button 
                variant="outline" 
                onClick={() => setIsSelectionMode(true)}
                className="w-full sm:w-auto gap-2 rounded-xl"
              >
                <Share2 className="w-4 h-4 text-primary" />
                Gerar Link de Download
              </Button>
              <Button className="w-full sm:w-auto shrink-0 rounded-xl" onClick={handleOpenUpload}>
                <Plus className="w-4 h-4 mr-2" />
                Fazer Upload
              </Button>
            </>
          ) : (
            <div className="flex items-center gap-2 w-full sm:w-auto bg-muted/40 p-1.5 rounded-xl border">
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={handleCancelSelection}
                className="text-xs h-8"
              >
                Cancelar
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={handleSelectAllFiles}
                className="text-xs h-8"
              >
                {selectedFileIds.length === filteredFiles.length ? 'Desmarcar' : 'Selecionar todos'}
              </Button>
              <Button 
                size="sm" 
                onClick={handleGenerateShareLink} 
                disabled={selectedFileIds.length === 0}
                className="text-xs h-8 gap-1.5 shadow-sm"
              >
                <Share2 className="w-3.5 h-3.5" />
                Confirmar ({selectedFileIds.length})
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
          <Input 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar por nome do arquivo, extensão ou categoria..."
            className="pl-10 h-10 bg-background rounded-xl border-border"
          />
          {search && (
            <button 
              onClick={() => setSearch('')}
              className="absolute right-3 top-2.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 max-w-full">
          <Button
            size="sm"
            variant={favoriteOnly ? "default" : "outline"}
            onClick={() => setFavoriteOnly(!favoriteOnly)}
            className={`rounded-xl text-xs gap-1.5 h-9 shrink-0 ${
              favoriteOnly 
                ? "bg-amber-500 hover:bg-amber-600 text-white border-transparent" 
                : "text-muted-foreground hover:text-amber-500 hover:border-amber-500/50"
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${favoriteOnly ? "fill-white" : ""}`} />
            Favoritos
          </Button>

          <Button
            size="sm"
            variant={selectedCategory === 'ALL' && !favoriteOnly ? "default" : "outline"}
            onClick={() => { setSelectedCategory('ALL'); }}
            className="rounded-xl text-xs h-9 shrink-0"
          >
            Todos
          </Button>

          {categories.map((c) => (
            <Button
              key={c.name}
              size="sm"
              variant={selectedCategory === c.id ? "default" : "outline"}
              onClick={() => {
                setSelectedCategory(c.id);
              }}
              className="rounded-xl text-xs h-9 shrink-0 gap-1.5"
            >
              <span>{c.name}</span>
              <span className="text-[10px] opacity-70 bg-muted/50 px-1.5 py-0.2 rounded-full font-mono">

              </span>
            </Button>
          ))}
        </div>
      </div>

      {/* Grid of Files */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-[148px] rounded-2xl bg-card/60 animate-pulse border border-border" />
          ))}
        </div>
      ) : filteredFiles.length === 0 ? (
        <div className="py-16 text-center bg-card/40 rounded-3xl border border-dashed border-border flex flex-col items-center justify-center p-6">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-3">
            <FolderOpen className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-foreground">Nenhum arquivo encontrado</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm">
            {search || selectedCategory !== 'ALL' || favoriteOnly
              ? "Nenhum arquivo corresponde aos filtros aplicados."
              : "Envie manuais, scripts, instaladores ou diagramas de rede para o repositório."}
          </p>
          {(search || selectedCategory !== 'ALL' || favoriteOnly) && (
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => { setSearch(''); setSelectedCategory('ALL'); setFavoriteOnly(false); }}
              className="mt-4 rounded-xl text-xs"
            >
              Limpar filtros
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredFiles.map((file) => {
            const formattedDate = file.createdAt 
              ? format(parseISO(file.createdAt), "dd/MM/yyyy", { locale: ptBR })
              : '';
            const subtitle = `${file.fileSize}${file.description ? ` • ${file.description}` : ''}`;

            return (
              <Card 
                key={file.id}
                className="group relative rounded-2xl border border-border/70 bg-card hover:border-primary/40 hover:shadow-md transition-all duration-200 p-3.5 flex flex-col justify-between gap-2.5 h-[148px]"
              >
                {/* 1. Header: Tag (Left) & Actions (Right) */}
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="outline" className="text-[11px] font-medium px-2 py-0.5 rounded-md border-border/70 text-muted-foreground bg-muted/30 truncate max-w-[130px]">
                    {file.category?.name || 'Documentos'}
                  </Badge>
                  
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => toggleFavoriteMutation.mutate(file.id)}
                      title={file.isFavorite ? "Remover dos favoritos" : "Favoritar"}
                      className={`p-1 rounded-md transition-colors ${
                        file.isFavorite 
                          ? "text-amber-400 hover:text-amber-500" 
                          : "text-muted-foreground/60 hover:text-amber-400"
                      }`}
                    >
                      <Star className={`w-4 h-4 ${file.isFavorite ? "fill-amber-400" : ""}`} />
                    </button>

                    <button
                      onClick={() => handleOpenEdit(file)}
                      title="Editar informações"
                      className="p-1 rounded-md text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => setFileToDelete(file.id)}
                      title="Excluir arquivo"
                      className="p-1 rounded-md text-muted-foreground hover:text-destructive transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 2. Middle Row: Icon (Left) & Title/Subtitle (Right) */}
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                    {getFileIcon(file.fileType)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 
                      onClick={() => handleDownload(file.fileUrl, file.originalName || file.name)}
                      className="font-semibold text-sm text-foreground hover:text-primary transition-colors cursor-pointer truncate leading-tight"
                      title={file.name}
                    >
                      {file.name}
                    </h3>
                    <p className="text-xs text-muted-foreground truncate mt-0.5" title={subtitle}>
                      {subtitle}
                    </p>
                  </div>
                </div>

                {/* 3. Bottom Row: Standard Download Button or Batch Selection Checkbox */}
                {isSelectionMode ? (
                  <div
                    onClick={() => handleToggleSelectFile(file.id)}
                    className={`w-full h-8 px-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                      selectedFileIds.includes(file.id)
                        ? "bg-primary/10 border-primary text-primary font-medium shadow-sm"
                        : "bg-muted/30 border-border/70 hover:border-primary/40 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <span className="text-xs select-none">
                      {selectedFileIds.includes(file.id) ? "Selecionado" : "Selecionar"}
                    </span>
                    <Checkbox
                      checked={selectedFileIds.includes(file.id)}
                      onCheckedChange={() => handleToggleSelectFile(file.id)}
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDownload(file.fileUrl, file.originalName || file.name)}
                    className="w-full h-8 text-xs font-medium rounded-xl border-border hover:border-primary/40 bg-muted/30 hover:bg-primary/10 hover:text-primary flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download ({file.fileSize})</span>
                  </Button>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Dialog: Upload File */}
      <Dialog open={isUploadOpen} onOpenChange={setIsUploadOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UploadCloud className="w-5 h-5 text-primary" />
              Upload de Arquivo
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleUploadSubmit} className="space-y-4 py-2">
            <div>
              <input
                type="file"
                ref={fileInputRef}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    if (file.size > uploadLimitMb * 1024 * 1024) {
                      toast.error(`O arquivo excedeu o limite máximo de ${uploadLimitMb}MB.`);
                      e.target.value = '';
                      setSelectedFile(null);
                      return;
                    }
                    setSelectedFile(file);
                    if (!formName) setFormName(file.name);
                  }
                }}
                className="hidden"
                id="file-upload-input"
              />
              <label
                htmlFor="file-upload-input"
                className="flex flex-col items-center justify-center border-2 border-dashed border-border hover:border-primary/50 bg-muted/20 hover:bg-muted/40 p-6 rounded-2xl cursor-pointer transition-colors text-center"
              >
                <UploadCloud className="w-8 h-8 text-primary mb-2" />
                <span className="text-sm font-semibold text-foreground">
                  {selectedFile ? selectedFile.name : "Clique para selecionar o arquivo"}
                </span>
                <span className="text-xs text-muted-foreground mt-1 text-center">
                  {selectedFile 
                    ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB` 
                    : `Suporta PDF, Scripts, Imagens, ZIPs, ISOs, Diagramas... (Máx ${uploadLimitMb}MB)`}
                </span>
              </label>
            </div>

            <div>
              <Label htmlFor="upload-name" className="text-xs font-semibold">
                Nome de Exibição (Opcional)
              </Label>
              <Input
                id="upload-name"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Ex: Manual de Configuração Mikrotik"
                className="mt-1 rounded-xl"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold">Categoria</Label>
                <button
                  type="button"
                  onClick={() => setIsCustomCategory(!isCustomCategory)}
                  className="text-xs text-primary hover:underline font-medium"
                >
                  {isCustomCategory ? "Selecionar existente" : "+ Criar nova categoria"}
                </button>
              </div>

              {isCustomCategory ? (
                <Input
                  value={customCategoryInput}
                  onChange={(e) => setCustomCategoryInput(e.target.value)}
                  placeholder="Nome da nova categoria"
                  className="mt-1.5 rounded-xl"
                  autoFocus
                />
              ) : (
                <Select value={formCategoryId} onValueChange={setFormCategoryId} required>
                  <SelectTrigger className="mt-1.5 rounded-xl">
                    <SelectValue placeholder="Selecione uma categoria" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((c: any) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div>
              <Label htmlFor="upload-desc" className="text-xs font-semibold">
                Descrição ou Instruções
              </Label>
              <Textarea
                id="upload-desc"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Finalidade deste arquivo e informações adicionais..."
                rows={2}
                className="mt-1 rounded-xl text-sm resize-none"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="upload-fav"
                checked={formIsFavorite}
                onChange={(e) => setFormIsFavorite(e.target.checked)}
                className="rounded text-primary focus:ring-primary h-4 w-4"
              />
              <Label htmlFor="upload-fav" className="text-xs cursor-pointer font-medium">
                Fixar este arquivo nos Favoritos ⭐
              </Label>
            </div>

            <DialogFooter className="pt-3 gap-2">
              <Button type="button" variant="outline" onClick={handleCloseUpload} className="rounded-xl">
                Cancelar
              </Button>
              <Button 
                type="submit" 
                disabled={uploadMutation.isPending || !selectedFile}
                className="rounded-xl"
              >
                {uploadMutation.isPending ? "Enviando..." : "Enviar Arquivo"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog: Edit File metadata */}
      <Dialog open={!!fileToEdit} onOpenChange={(open) => !open && setFileToEdit(null)}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Edit3 className="w-5 h-5 text-primary" />
              Editar Arquivo
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleEditSubmit} className="space-y-4 py-2">
            <div>
              <Label htmlFor="edit-name" className="text-xs font-semibold">
                Nome de Exibição
              </Label>
              <Input
                id="edit-name"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="mt-1 rounded-xl"
                required
              />
            </div>

            <div>
              <Label className="text-xs font-semibold">Categoria</Label>
              <Select value={formCategoryId} onValueChange={setFormCategoryId} required>
                <SelectTrigger className="mt-1.5 rounded-xl">
                  <SelectValue placeholder="Selecione uma categoria" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c: any) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="edit-desc" className="text-xs font-semibold">
                Descrição ou Instruções
              </Label>
              <Textarea
                id="edit-desc"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Finalidade deste arquivo..."
                rows={2}
                className="mt-1 rounded-xl text-sm resize-none"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="edit-fav"
                checked={formIsFavorite}
                onChange={(e) => setFormIsFavorite(e.target.checked)}
                className="rounded text-primary focus:ring-primary h-4 w-4"
              />
              <Label htmlFor="edit-fav" className="text-xs cursor-pointer font-medium">
                Fixar este arquivo nos Favoritos ⭐
              </Label>
            </div>

            <DialogFooter className="pt-3 gap-2">
              <Button type="button" variant="outline" onClick={() => setFileToEdit(null)} className="rounded-xl">
                Cancelar
              </Button>
              <Button 
                type="submit" 
                disabled={updateMutation.isPending}
                className="rounded-xl"
              >
                {updateMutation.isPending ? "Salvando..." : "Salvar Alterações"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirm Delete */}
      <ConfirmDialog
        open={!!fileToDelete}
        onOpenChange={(open) => !open && setFileToDelete(null)}
        onConfirm={() => fileToDelete && deleteMutation.mutate(fileToDelete)}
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
    </div>
  );
}
