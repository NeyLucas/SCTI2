import React, { useState, useRef, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { atomicCache } from '@/lib/cacheUtils';
import { 
  Search, Wrench, Download, Plus, ExternalLink, 
  Trash2, Edit3, X, UploadCloud, Star, Sparkles, Share2 
} from "lucide-react";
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
import { toolService, InternalTool } from "@/services/toolService";
import { shareService, FileKiwiShareResult } from "@/services/shareService";
import { useSettings } from "@/contexts/SettingsContext";
import { isValidUrl } from "@/lib/masks";
import { getFileUrl, downloadFile } from "@/lib/utils";

export function Tools() {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { uploadLimitMb } = useSettings();

  // Filters
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [favoriteOnly, setFavoriteOnly] = useState(false);

  // Dialogs
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [toolToEdit, setToolToEdit] = useState<InternalTool | null>(null);
  const [toolToDelete, setToolToDelete] = useState<string | null>(null);

  // Batch Selection & FileKiwi Share State
  const [isSelectionMode, setIsSelectionMode] = useState(false);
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

  // Query: Tools (Chave estática para sincronização atômica instantânea)
  const { data: tools = [], isLoading } = useQuery({
    queryKey: ['internal-tools'],
    queryFn: () => toolService.getTools(),
  });

  // Filtro no cliente para resposta instantânea na interface
  const filteredTools = useMemo(() => {
    return tools.filter((tool) => {
      const matchesSearch = !search || 
        tool.name.toLowerCase().includes(search.toLowerCase()) ||
        (tool.version && tool.version.toLowerCase().includes(search.toLowerCase())) ||
        (tool.fileName && tool.fileName.toLowerCase().includes(search.toLowerCase())) ||
        (tool.description && tool.description.toLowerCase().includes(search.toLowerCase())) ||
        (tool.category?.name && tool.category.name.toLowerCase().includes(search.toLowerCase()));
      const matchesCategory = selectedCategory === 'ALL' || tool.categoryId === selectedCategory;
      const matchesFavorite = !favoriteOnly || tool.isFavorite;
      return matchesSearch && matchesCategory && matchesFavorite;
    });
  }, [tools, search, selectedCategory, favoriteOnly]);

  // Query: Categories
  const { data: categories = [] } = useQuery({
    queryKey: ['internal-tools-categories'],
    queryFn: () => toolService.getCategories(),
  });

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
    mutationFn: ({ id, formData }: { id: string; formData: FormData }) => toolService.updateTool(id, formData),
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
    },
    onError: () => toast.error('Erro ao alternar favorito.'),
  });

  const handleOpenDialog = (tool?: InternalTool) => {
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
    setIsDialogOpen(false);
    setToolToEdit(null);
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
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
    if (isCustomCategory && customCategoryInput.trim()) formData.append('categoryName', customCategoryInput.trim());
    if (formVersion.trim()) formData.append('version', formVersion.trim());
    if (formDescription.trim()) formData.append('description', formDescription.trim());
    if (formExternalUrl.trim()) formData.append('externalUrl', formExternalUrl.trim());
    formData.append('isFavorite', String(formIsFavorite));

    if (selectedFile) {
      formData.append('file', selectedFile);
    }

    if (toolToEdit) {
      if (removeExistingFile) {
        formData.append('removeFile', 'true');
      }
      updateMutation.mutate({ id: toolToEdit.id, formData });
    } else {
      createMutation.mutate(formData);
    }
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
    setSelectedToolIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllTools = () => {
    const downloadableTools = filteredTools.filter(t => !!t.fileUrl);
    if (selectedToolIds.length === downloadableTools.length) {
      setSelectedToolIds([]);
    } else {
      setSelectedToolIds(downloadableTools.map(t => t.id));
    }
  };

  const handleCancelSelection = () => {
    setIsSelectionMode(false);
    setSelectedToolIds([]);
  };

  const handleGenerateShareLink = async () => {
    if (selectedToolIds.length === 0) return;
    setIsShareModalOpen(true);
    setIsSharing(true);
    setShareResult(null);

    try {
      const items = selectedToolIds.map(id => ({ id, type: 'TOOL' as const }));
      const result = await shareService.shareViaFileKiwi(items, 'Ferramentas SCTI');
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
            <Wrench className="w-8 h-8 text-primary" />
            Ferramentas & Utilitários
          </h1>
          <p className="text-muted-foreground mt-1">
            Softwares de suporte, instaladores, scripts e ferramentas operacionais da equipe de TI.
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
              <Button onClick={() => handleOpenDialog()} className="w-full sm:w-auto shrink-0 rounded-xl">
                <Plus className="w-4 h-4 mr-2" />
                Nova Ferramenta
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
                onClick={handleSelectAllTools}
                className="text-xs h-8"
              >
                {selectedToolIds.length === filteredTools.filter(t => !!t.fileUrl).length ? 'Desmarcar' : 'Selecionar todos'}
              </Button>
              <Button 
                size="sm" 
                onClick={handleGenerateShareLink} 
                disabled={selectedToolIds.length === 0}
                className="text-xs h-8 gap-1.5 shadow-sm"
              >
                <Share2 className="w-3.5 h-3.5" />
                Confirmar ({selectedToolIds.length})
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
            placeholder="Pesquisar por nome, versão, executável ou descrição..."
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

      {/* Grid of Tools */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-[148px] rounded-2xl bg-card/60 animate-pulse border border-border" />
          ))}
        </div>
      ) : filteredTools.length === 0 ? (
        <div className="py-16 text-center bg-card/40 rounded-3xl border border-dashed border-border flex flex-col items-center justify-center p-6">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-3">
            <Wrench className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-foreground">Nenhuma ferramenta encontrada</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm">
            {search || selectedCategory !== 'ALL' || favoriteOnly
              ? "Nenhuma ferramenta corresponde aos filtros selecionados."
              : "Cadastre utilitários, instaladores ou links para executáveis rápidos."}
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
          {filteredTools.map((tool) => {
            const hasFile = !!tool.fileUrl;
            const hasExternal = !!tool.externalUrl;
            const subtitle = tool.version 
              ? `v${tool.version}${tool.description ? ` • ${tool.description}` : ''}`
              : (tool.description || (tool.fileSize ? `${tool.fileSize}` : 'Utilitário interno'));

            return (
              <Card 
                key={tool.id}
                className="group relative rounded-2xl border border-border/70 bg-card hover:border-primary/40 hover:shadow-md transition-all duration-200 p-3.5 flex flex-col justify-between gap-2.5 h-[148px]"
              >
                {/* 1. Header: Tag (Left) & Actions (Right) */}
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="outline" className="text-[11px] font-medium px-2 py-0.5 rounded-md border-border/70 text-muted-foreground bg-muted/30 truncate max-w-[130px]">
                    {tool.category?.name || 'Utilitários'}
                  </Badge>
                  
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => toggleFavoriteMutation.mutate(tool.id)}
                      title={tool.isFavorite ? "Remover dos favoritos" : "Favoritar"}
                      className={`p-1 rounded-md transition-colors ${
                        tool.isFavorite 
                          ? "text-amber-400 hover:text-amber-500" 
                          : "text-muted-foreground/60 hover:text-amber-400"
                      }`}
                    >
                      <Star className={`w-4 h-4 ${tool.isFavorite ? "fill-amber-400" : ""}`} />
                    </button>

                    <button
                      onClick={() => handleOpenDialog(tool)}
                      title="Editar ferramenta"
                      className="p-1 rounded-md text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => setToolToDelete(tool.id)}
                      title="Excluir ferramenta"
                      className="p-1 rounded-md text-muted-foreground hover:text-destructive transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 2. Middle Row: Icon (Left) & Title/Subtitle (Right) */}
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                    <Wrench className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 
                      onClick={() => {
                        if (hasFile) handleDownload(tool.fileUrl!, tool.fileName || `${tool.name}.exe`);
                        else if (hasExternal) handleOpenExternal(tool.externalUrl!);
                      }}
                      className="font-semibold text-sm text-foreground hover:text-primary transition-colors cursor-pointer truncate leading-tight"
                      title={tool.name}
                    >
                      {tool.name}
                    </h3>
                    <p className="text-xs text-muted-foreground truncate mt-0.5" title={subtitle}>
                      {subtitle}
                    </p>
                  </div>
                </div>

                {/* 3. Bottom Row: Standard Action Button or Batch Selection Checkbox */}
                {isSelectionMode ? (
                  hasFile ? (
                    <div
                      onClick={() => handleToggleSelectTool(tool.id)}
                      className={`w-full h-8 px-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                        selectedToolIds.includes(tool.id)
                          ? "bg-primary/10 border-primary text-primary font-medium shadow-sm"
                          : "bg-muted/30 border-border/70 hover:border-primary/40 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <span className="text-xs select-none">
                        {selectedToolIds.includes(tool.id) ? "Selecionado" : "Selecionar"}
                      </span>
                      <Checkbox
                        checked={selectedToolIds.includes(tool.id)}
                        onCheckedChange={() => handleToggleSelectTool(tool.id)}
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  ) : (
                    <div className="w-full h-8 text-[11px] text-muted-foreground/60 flex items-center justify-center bg-muted/10 rounded-xl border border-dashed border-border/40">
                      Link externo (sem arquivo)
                    </div>
                  )
                ) : hasFile ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDownload(tool.fileUrl!, tool.fileName || `${tool.name}.exe`)}
                    className="w-full h-8 text-xs font-medium rounded-xl border-border hover:border-primary/40 bg-muted/30 hover:bg-primary/10 hover:text-primary flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download {tool.fileSize ? `(${tool.fileSize})` : ''}</span>
                  </Button>
                ) : hasExternal ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleOpenExternal(tool.externalUrl!)}
                    className="w-full h-8 text-xs font-medium rounded-xl border-border hover:border-primary/40 bg-muted/30 hover:bg-primary/10 hover:text-primary flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Página oficial de download</span>
                  </Button>
                ) : (
                  <div className="w-full h-8 text-xs text-muted-foreground flex items-center justify-center bg-muted/20 rounded-xl border border-dashed border-border/60">
                    Sem arquivo anexado
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Dialog: Create / Edit */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wrench className="w-5 h-5 text-primary" />
              {toolToEdit ? "Editar Ferramenta" : "Nova Ferramenta Interna"}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4 py-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <Label htmlFor="tool-name" className="text-xs font-semibold">
                  Nome da Ferramenta <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="tool-name"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Ex: AnyDesk, Advanced IP Scanner..."
                  className="mt-1 rounded-xl"
                  required
                />
              </div>

              <div>
                <Label htmlFor="tool-version" className="text-xs font-semibold">
                  Versão
                </Label>
                <Input
                  id="tool-version"
                  value={formVersion}
                  onChange={(e) => setFormVersion(e.target.value)}
                  placeholder="Ex: 8.0.1"
                  className="mt-1 rounded-xl"
                />
              </div>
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
              <Label htmlFor="tool-desc" className="text-xs font-semibold">
                Descrição ou Instrução de Uso
              </Label>
              <Textarea
                id="tool-desc"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Finalidade desta ferramenta e instruções para a equipe..."
                rows={2}
                className="mt-1 rounded-xl text-sm resize-none"
              />
            </div>

            <div>
              <Label htmlFor="tool-url" className="text-xs font-semibold">
                Link Externo / Página de Download Oficial
              </Label>
              <Input
                id="tool-url"
                value={formExternalUrl}
                onChange={(e) => setFormExternalUrl(e.target.value)}
                placeholder="https://exemplo.com/download"
                className="mt-1 rounded-xl font-mono text-sm"
              />
            </div>

            {/* File Upload Section */}
            <div className="border border-border/80 rounded-2xl p-3.5 bg-muted/20">
              <Label className="text-xs font-semibold flex items-center justify-between">
                <span>Anexo de Executável / Instalador Local</span>
                {toolToEdit?.fileName && !removeExistingFile && (
                  <span className="text-[11px] text-muted-foreground">
                    Atual: <strong>{toolToEdit.fileName}</strong> ({toolToEdit.fileSize})
                  </span>
                )}
              </Label>

              {toolToEdit?.fileName && !removeExistingFile && (
                <div className="mt-2 flex items-center justify-between text-xs bg-card p-2 rounded-xl border border-border">
                  <span className="truncate max-w-[280px] font-mono">{toolToEdit.fileName}</span>
                  <button
                    type="button"
                    onClick={() => setRemoveExistingFile(true)}
                    className="text-destructive hover:underline text-xs"
                  >
                    Remover anexo
                  </button>
                </div>
              )}

              {(!toolToEdit?.fileName || removeExistingFile) && (
                <div className="mt-2">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      if (file && file.size > uploadLimitMb * 1024 * 1024) {
                        toast.error(`O arquivo excedeu o limite máximo de ${uploadLimitMb}MB.`);
                        e.target.value = '';
                        setSelectedFile(null);
                        return;
                      }
                      setSelectedFile(file);
                    }}
                    className="hidden"
                    id="tool-file-input"
                  />
                  <label
                    htmlFor="tool-file-input"
                    className="flex flex-col items-center justify-center border-2 border-dashed border-border hover:border-primary/50 bg-card/60 hover:bg-card/80 p-3 rounded-xl cursor-pointer transition-colors text-center"
                  >
                    <UploadCloud className="w-6 h-6 text-muted-foreground mb-1" />
                    <span className="text-xs font-medium text-foreground">
                      {selectedFile ? selectedFile.name : `Clique para selecionar o instalador (Máx ${uploadLimitMb}MB)`}
                    </span>
                    {selectedFile && (
                      <span className="text-[10px] text-muted-foreground mt-0.5 font-mono">
                        {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                      </span>
                    )}
                  </label>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="tool-fav"
                checked={formIsFavorite}
                onChange={(e) => setFormIsFavorite(e.target.checked)}
                className="rounded text-primary focus:ring-primary h-4 w-4"
              />
              <Label htmlFor="tool-fav" className="text-xs cursor-pointer font-medium">
                Fixar esta ferramenta nos Favoritos ⭐
              </Label>
            </div>

            <DialogFooter className="pt-3 gap-2">
              <Button type="button" variant="outline" onClick={handleCloseDialog} className="rounded-xl">
                Cancelar
              </Button>
              <Button 
                type="submit" 
                disabled={createMutation.isPending || updateMutation.isPending}
                className="rounded-xl"
              >
                {createMutation.isPending || updateMutation.isPending ? "Salvando..." : "Salvar Ferramenta"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirm Delete */}
      <ConfirmDialog
        open={!!toolToDelete}
        onOpenChange={(open) => !open && setToolToDelete(null)}
        onConfirm={() => toolToDelete && deleteMutation.mutate(toolToDelete)}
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
