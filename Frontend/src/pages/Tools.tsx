import React, { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  Search, Wrench, Download, Plus, ExternalLink, 
  Trash2, Edit3, X, UploadCloud, Sparkles 
} from "lucide-react";
import { toast } from "sonner";

import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toolService, InternalTool } from "@/services/toolService";

export function Tools() {
  const queryClient = useQueryClient();

  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  // Dialog States
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTool, setEditingTool] = useState<InternalTool | null>(null);
  const [toolToDelete, setToolToDelete] = useState<string | null>(null);

  // Form States
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formCategory, setFormCategory] = useState('Utilitários');
  const [isCreatingNewCategory, setIsCreatingNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [formVersion, setFormVersion] = useState('');
  const [formExternalUrl, setFormExternalUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [removeExistingFile, setRemoveExistingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch Tools
  const { data: tools = [], isLoading } = useQuery({
    queryKey: ['internal-tools', searchQuery, selectedCategory],
    queryFn: () => toolService.getTools({
      search: searchQuery || undefined,
      category: selectedCategory !== 'ALL' ? selectedCategory : undefined,
    })
  });

  // Fetch Categories
  const { data: categories = [] } = useQuery({
    queryKey: ['internal-tool-categories'],
    queryFn: () => toolService.getCategories()
  });

  // Mutations
  const createMutation = useMutation({
    mutationFn: (formData: FormData) => toolService.createTool(formData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['internal-tools'] });
      queryClient.invalidateQueries({ queryKey: ['internal-tool-categories'] });
      toast.success('Ferramenta cadastrada com sucesso!');
      closeDialog();
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || 'Erro ao cadastrar ferramenta');
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, formData }: { id: string; formData: FormData }) => 
      toolService.updateTool(id, formData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['internal-tools'] });
      queryClient.invalidateQueries({ queryKey: ['internal-tool-categories'] });
      toast.success('Ferramenta atualizada com sucesso!');
      closeDialog();
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || 'Erro ao atualizar ferramenta');
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => toolService.deleteTool(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['internal-tools'] });
      queryClient.invalidateQueries({ queryKey: ['internal-tool-categories'] });
      toast.success('Ferramenta excluída com sucesso');
      setToolToDelete(null);
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || 'Erro ao excluir ferramenta');
    }
  });

  const handleOpenCreate = () => {
    setEditingTool(null);
    setFormName('');
    setFormDescription('');
    setFormCategory(categories[0]?.name || 'Utilitários');
    setIsCreatingNewCategory(false);
    setNewCategoryName('');
    setFormVersion('');
    setFormExternalUrl('');
    setSelectedFile(null);
    setRemoveExistingFile(false);
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (tool: InternalTool) => {
    setEditingTool(tool);
    setFormName(tool.name);
    setFormDescription(tool.description || '');
    setFormCategory(tool.category);
    setIsCreatingNewCategory(false);
    setNewCategoryName('');
    setFormVersion(tool.version || '');
    setFormExternalUrl(tool.externalUrl || '');
    setSelectedFile(null);
    setRemoveExistingFile(false);
    setIsDialogOpen(true);
  };

  const closeDialog = () => {
    setIsDialogOpen(false);
    setEditingTool(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formName.trim()) {
      toast.error('Informe o nome do programa / ferramenta');
      return;
    }

    const finalCategory = isCreatingNewCategory && newCategoryName.trim()
      ? newCategoryName.trim()
      : (formCategory || 'Utilitários');

    const formData = new FormData();
    formData.append('name', formName.trim());
    formData.append('description', formDescription.trim());
    formData.append('category', finalCategory);
    if (formVersion.trim()) formData.append('version', formVersion.trim());
    if (formExternalUrl.trim()) formData.append('externalUrl', formExternalUrl.trim());
    if (selectedFile) formData.append('file', selectedFile);
    if (removeExistingFile) formData.append('removeFile', 'true');

    if (editingTool) {
      updateMutation.mutate({ id: editingTool.id, formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleActionClick = (tool: InternalTool) => {
    if (tool.fileUrl) {
      const downloadName = encodeURIComponent(tool.fileName || `${tool.name}.exe`);
      const link = document.createElement('a');
      link.href = `${tool.fileUrl}?download=true&filename=${downloadName}`;
      link.setAttribute('download', tool.fileName || `${tool.name}.exe`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success(`Iniciando download de ${tool.name}...`);
    } else if (tool.externalUrl) {
      window.open(tool.externalUrl, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-gradient-to-r from-card via-card/80 to-primary/5 p-6 rounded-3xl border border-border shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
              <Wrench className="w-5 h-5" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Ferramentas Internas</h1>
          </div>
          <p className="text-muted-foreground mt-2 text-sm sm:text-base">
            Programas executáveis, utilitários de diagnóstico, instaladores e scripts para agilizar o atendimento de TI.
          </p>
        </div>
        <Button onClick={handleOpenCreate} className="shrink-0 shadow-md hover:shadow-primary/20">
          <Plus className="w-4 h-4 mr-2" />
          Novo Executável
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-card/50 p-4 rounded-3xl border border-border shadow-sm">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          <Badge 
            variant={selectedCategory === 'ALL' ? 'default' : 'outline'}
            onClick={() => setSelectedCategory('ALL')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-full cursor-pointer transition-all shrink-0 ${
              selectedCategory === 'ALL' ? 'shadow-sm' : 'hover:bg-muted text-muted-foreground'
            }`}
          >
            Todas ({tools.length})
          </Badge>
          {categories.map((cat) => (
            <Badge 
              key={cat.name}
              variant={selectedCategory === cat.name ? 'default' : 'outline'}
              onClick={() => setSelectedCategory(cat.name)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-full cursor-pointer transition-all shrink-0 ${
                selectedCategory === cat.name ? 'shadow-sm' : 'hover:bg-muted text-muted-foreground'
              }`}
            >
              {cat.name} ({cat.count})
            </Badge>
          ))}
        </div>

        <div className="relative w-full md:w-72 shrink-0">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar ferramentas..." 
            className="pl-9 pr-8 bg-muted/40 h-9 rounded-xl text-sm"
          />
          {searchQuery && (
            <button 
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Standardized Grid of Cards */}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <Card key={i} className="animate-pulse h-[180px] bg-card/60 rounded-2xl" />
          ))}
        </div>
      ) : tools.length === 0 ? (
        <div className="text-center py-16 px-4 bg-card/40 rounded-3xl border border-dashed border-border">
          <Wrench className="w-12 h-12 mx-auto text-muted-foreground/40 mb-3" />
          <h3 className="text-lg font-semibold text-foreground">Nenhuma ferramenta encontrada</h3>
          <p className="text-muted-foreground text-sm max-w-md mx-auto mt-1">
            {searchQuery || selectedCategory !== 'ALL'
              ? 'Tente alterar a pesquisa ou selecionar outra categoria.'
              : 'Cadastre a primeira ferramenta ou instalador para a equipe técnica.'}
          </p>
          <Button onClick={handleOpenCreate} className="mt-4">
            <Plus className="w-4 h-4 mr-2" />
            Cadastrar Ferramenta
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {tools.map((tool) => (
            <Card 
              key={tool.id} 
              className="group relative rounded-2xl border border-border/70 bg-card hover:border-primary/40 hover:shadow-md transition-all duration-200 p-4 flex flex-col justify-between h-[185px]"
            >
              {/* Top Row: Category Tag (Left) & Actions (Right: Edit, Delete) */}
              <div className="flex items-center justify-between gap-2">
                <Badge 
                  variant="outline" 
                  className="text-[11px] font-medium px-2 py-0.5 rounded-md border-border/70 text-muted-foreground bg-muted/30 truncate max-w-[150px]"
                >
                  {tool.category}
                </Badge>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenEdit(tool);
                    }}
                    className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                    title="Editar ferramenta"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setToolToDelete(tool.id);
                    }}
                    className="p-1 rounded-md hover:bg-destructive/10 text-destructive/80 hover:text-destructive transition-colors"
                    title="Excluir ferramenta"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Middle Row: Icon Box (Left) & Title/Subtitle (Right) */}
              <div className="flex items-center gap-3 my-auto">
                <div 
                  onClick={() => handleActionClick(tool)}
                  className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0 cursor-pointer group-hover:scale-105 transition-transform"
                  title="Executar ação"
                >
                  <Wrench className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 
                    onClick={() => handleActionClick(tool)}
                    className="font-semibold text-sm text-foreground hover:text-primary transition-colors truncate cursor-pointer leading-tight" 
                    title={tool.name}
                  >
                    {tool.name}
                  </h3>
                  <p className="text-xs text-muted-foreground truncate mt-0.5">
                    {tool.version ? `v${tool.version}` : ''}
                    {tool.version && (tool.fileSize || tool.description) ? ' • ' : ''}
                    {tool.fileSize || tool.description || 'Utilitário'}
                  </p>
                </div>
              </div>

              {/* Bottom Row: Action Button (Download or Página Oficial de Download) */}
              <div>
                {tool.fileUrl ? (
                  <Button
                    variant="outline"
                    onClick={() => handleActionClick(tool)}
                    className="w-full h-9 rounded-xl text-xs font-medium flex items-center justify-center gap-2 border-border/70 hover:border-primary/50 hover:bg-primary/5 hover:text-primary transition-all"
                  >
                    <span>Download</span>
                    <Download className="w-4 h-4" />
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    onClick={() => handleActionClick(tool)}
                    className="w-full h-9 rounded-xl text-xs font-medium flex items-center justify-center gap-2 border-border/70 hover:border-primary/50 hover:bg-primary/5 hover:text-primary transition-all"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Página oficial de download</span>
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-primary" />
              {editingTool ? 'Editar Ferramenta' : 'Nova Ferramenta Interna'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="tool-name">Nome do Utilitário / Executável *</Label>
              <Input 
                id="tool-name"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Ex: AnyDesk Corporativo, PuTTY SSH, etc."
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label>Categoria *</Label>
                  <Button 
                    type="button" 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => setIsCreatingNewCategory(!isCreatingNewCategory)}
                    className="h-6 text-[11px] text-primary p-0"
                  >
                    {isCreatingNewCategory ? 'Existente' : '+ Nova'}
                  </Button>
                </div>

                {isCreatingNewCategory ? (
                  <Input 
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="Nome da categoria..."
                    autoFocus
                  />
                ) : (
                  <Select value={formCategory} onValueChange={setFormCategory}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione..." />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.length > 0 ? (
                        categories.map(cat => (
                          <SelectItem key={cat.name} value={cat.name}>
                            {cat.name}
                          </SelectItem>
                        ))
                      ) : (
                        <>
                          <SelectItem value="Utilitários">Utilitários</SelectItem>
                          <SelectItem value="Acesso Remoto">Acesso Remoto</SelectItem>
                          <SelectItem value="Redes">Redes</SelectItem>
                          <SelectItem value="Automação">Automação</SelectItem>
                        </>
                      )}
                    </SelectContent>
                  </Select>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tool-ver">Versão (Opcional)</Label>
                <Input 
                  id="tool-ver"
                  value={formVersion}
                  onChange={(e) => setFormVersion(e.target.value)}
                  placeholder="Ex: 8.0.1"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tool-desc">Descrição / Instruções de Uso</Label>
              <Textarea 
                id="tool-desc"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Para que serve este executável e parâmetros recomendados..."
                className="h-20 text-sm"
              />
            </div>

            <div className="space-y-2 pt-1 border-t border-border">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Arquivo Executável ou Link de Download
              </Label>

              <div className="space-y-1.5">
                <Label htmlFor="tool-url" className="text-xs">Link Externo / Download Oficial</Label>
                <Input 
                  id="tool-url"
                  value={formExternalUrl}
                  onChange={(e) => setFormExternalUrl(e.target.value)}
                  placeholder="Ex: https://download.anydesk.com/AnyDesk.exe"
                  className="text-xs font-mono"
                />
              </div>

              <div className="space-y-1.5 pt-1">
                <Label className="text-xs">Ou enviar arquivo (.exe, .msi, .zip, .bat, .ps1)</Label>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)} 
                  className="hidden" 
                />

                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full border-dashed h-16 flex items-center justify-center gap-2 hover:bg-muted/50 text-xs"
                >
                  <UploadCloud className="w-4 h-4 text-primary" />
                  <span>{selectedFile ? selectedFile.name : (editingTool?.fileName ? `Substituir: ${editingTool.fileName}` : 'Selecionar arquivo para upload')}</span>
                </Button>

                {editingTool?.fileName && !selectedFile && !removeExistingFile && (
                  <div className="flex items-center justify-between text-xs p-2 bg-muted/40 rounded-lg">
                    <span className="truncate">Arquivo atual: {editingTool.fileName}</span>
                    <button 
                      type="button" 
                      onClick={() => setRemoveExistingFile(true)}
                      className="text-destructive hover:underline ml-2"
                    >
                      Remover
                    </button>
                  </div>
                )}
              </div>
            </div>

            <DialogFooter className="pt-3">
              <Button type="button" variant="outline" onClick={closeDialog}>
                Cancelar
              </Button>
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                {createMutation.isPending || updateMutation.isPending ? 'Salvando...' : (editingTool ? 'Salvar Alterações' : 'Cadastrar Ferramenta')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <ConfirmDialog 
        open={!!toolToDelete}
        onOpenChange={(open) => !open && setToolToDelete(null)}
        onConfirm={() => {
          if (toolToDelete) {
            deleteMutation.mutate(toolToDelete);
          }
        }}
        title="Excluir Ferramenta"
        description="Tem certeza que deseja excluir esta ferramenta e seu executável anexado?"
        confirmText="Sim, Excluir"
        cancelText="Cancelar"
        variant="destructive"
      />
    </div>
  );
}
