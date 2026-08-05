import React, { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  Plus, Search, FileText, Download, Trash2, Edit3, 
  UploadCloud, X, FolderOpen, FileCode, Image as ImageIcon, 
  FileArchive, Network, File, Sparkles 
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
import { fileService, SharedFile } from "@/services/fileService";

function getFileIcon(type: string) {
  switch (type.toLowerCase()) {
    case 'pdf':
      return <FileText className="w-5 h-5 text-red-500" />;
    case 'script':
      return <FileCode className="w-5 h-5 text-blue-500" />;
    case 'diagram':
      return <Network className="w-5 h-5 text-emerald-500" />;
    case 'image':
      return <ImageIcon className="w-5 h-5 text-purple-500" />;
    case 'archive':
      return <FileArchive className="w-5 h-5 text-amber-500" />;
    default:
      return <File className="w-5 h-5 text-muted-foreground" />;
  }
}

export function Files() {
  const queryClient = useQueryClient();

  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedType, setSelectedType] = useState<string>('ALL');

  // Dialog States
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  const [editingFile, setEditingFile] = useState<SharedFile | null>(null);
  const [fileToDelete, setFileToDelete] = useState<string | null>(null);

  // Form States
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState('Documentos');
  const [isCreatingNewCategory, setIsCreatingNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch Files
  const { data: files = [], isLoading } = useQuery({
    queryKey: ['shared-files', searchQuery, selectedCategory, selectedType],
    queryFn: () => fileService.getFiles({
      search: searchQuery || undefined,
      category: selectedCategory !== 'ALL' ? selectedCategory : undefined,
      type: selectedType !== 'ALL' ? selectedType : undefined,
    })
  });

  // Fetch Categories
  const { data: categories = [] } = useQuery({
    queryKey: ['shared-file-categories'],
    queryFn: () => fileService.getCategories()
  });

  // Mutations
  const createMutation = useMutation({
    mutationFn: (formData: FormData) => fileService.createFile(formData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['shared-files'] });
      queryClient.invalidateQueries({ queryKey: ['shared-file-categories'] });
      toast.success('Arquivo enviado com sucesso!');
      closeDialog();
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || 'Erro ao enviar arquivo');
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => 
      fileService.updateFile(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['shared-files'] });
      queryClient.invalidateQueries({ queryKey: ['shared-file-categories'] });
      toast.success('Informações do arquivo atualizadas!');
      closeDialog();
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || 'Erro ao atualizar arquivo');
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => fileService.deleteFile(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['shared-files'] });
      queryClient.invalidateQueries({ queryKey: ['shared-file-categories'] });
      toast.success('Arquivo removido com sucesso');
      setFileToDelete(null);
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || 'Erro ao excluir arquivo');
    }
  });

  const handleOpenUpload = () => {
    setEditingFile(null);
    setFormName('');
    setFormCategory(categories[0]?.name || 'Documentos');
    setIsCreatingNewCategory(false);
    setNewCategoryName('');
    setFormDescription('');
    setSelectedFile(null);
    setIsUploadDialogOpen(true);
  };

  const handleOpenEdit = (file: SharedFile) => {
    setEditingFile(file);
    setFormName(file.name);
    setFormCategory(file.category);
    setIsCreatingNewCategory(false);
    setNewCategoryName('');
    setFormDescription(file.description || '');
    setSelectedFile(null);
    setIsUploadDialogOpen(true);
  };

  const closeDialog = () => {
    setIsUploadDialogOpen(false);
    setEditingFile(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const finalCategory = isCreatingNewCategory && newCategoryName.trim()
      ? newCategoryName.trim()
      : (formCategory || 'Documentos');

    if (editingFile) {
      updateMutation.mutate({
        id: editingFile.id,
        data: {
          name: formName.trim() || editingFile.originalName,
          category: finalCategory,
          description: formDescription.trim() || null,
        }
      });
    } else {
      if (!selectedFile) {
        toast.error('Selecione um arquivo para enviar');
        return;
      }

      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('name', formName.trim() || selectedFile.name);
      formData.append('category', finalCategory);
      if (formDescription.trim()) formData.append('description', formDescription.trim());

      createMutation.mutate(formData);
    }
  };

  const handleDownload = (file: SharedFile) => {
    const downloadName = encodeURIComponent(file.originalName || file.name);
    const link = document.createElement('a');
    link.href = `${file.fileUrl}?download=true&filename=${downloadName}`;
    link.setAttribute('download', file.originalName || file.name);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Iniciando download de ${file.name}...`);
  };

  const fileTypes = [
    { id: 'ALL', label: 'Todos os Tipos' },
    { id: 'pdf', label: 'PDFs' },
    { id: 'script', label: 'Scripts (.ps1, .bat)' },
    { id: 'diagram', label: 'Diagramas (.vsdx)' },
    { id: 'image', label: 'Imagens' },
    { id: 'document', label: 'Documentos' },
    { id: 'archive', label: 'Compactados' },
  ];

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-gradient-to-r from-card via-card/80 to-primary/5 p-6 rounded-3xl border border-border shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
              <FolderOpen className="w-5 h-5" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Repositório de Arquivos</h1>
          </div>
          <p className="text-muted-foreground mt-2 text-sm sm:text-base">
            Documentos, procedimentos, manuais, scripts operacionais, assets e mídias compartilhadas do departamento de TI.
          </p>
        </div>
        <Button onClick={handleOpenUpload} className="shrink-0 shadow-md hover:shadow-primary/20">
          <Plus className="w-4 h-4 mr-2" />
          Fazer Upload
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-card/50 p-4 rounded-3xl border border-border shadow-sm">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          <Badge 
            variant={selectedCategory === 'ALL' && selectedType === 'ALL' ? 'default' : 'outline'}
            onClick={() => { setSelectedCategory('ALL'); setSelectedType('ALL'); }}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-full cursor-pointer transition-all shrink-0 ${
              selectedCategory === 'ALL' && selectedType === 'ALL' ? 'shadow-sm' : 'hover:bg-muted text-muted-foreground'
            }`}
          >
            Todos ({files.length})
          </Badge>
          {categories.map((cat) => (
            <Badge 
              key={cat.name}
              variant={selectedCategory === cat.name ? 'default' : 'outline'}
              onClick={() => { setSelectedCategory(cat.name); }}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-full cursor-pointer transition-all shrink-0 ${
                selectedCategory === cat.name ? 'shadow-sm' : 'hover:bg-muted text-muted-foreground'
              }`}
            >
              {cat.name} ({cat.count})
            </Badge>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Select value={selectedType} onValueChange={setSelectedType}>
            <SelectTrigger className="w-36 h-9 text-xs rounded-xl bg-muted/40">
              <SelectValue placeholder="Tipo de arquivo" />
            </SelectTrigger>
            <SelectContent>
              {fileTypes.map(t => (
                <SelectItem key={t.id} value={t.id} className="text-xs">
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="relative w-full sm:w-64 shrink-0">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar arquivos..." 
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
      </div>

      {/* Standardized Grid of Cards */}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <Card key={i} className="animate-pulse h-[180px] bg-card/60 rounded-2xl" />
          ))}
        </div>
      ) : files.length === 0 ? (
        <div className="text-center py-16 px-4 bg-card/40 rounded-3xl border border-dashed border-border">
          <FolderOpen className="w-12 h-12 mx-auto text-muted-foreground/40 mb-3" />
          <h3 className="text-lg font-semibold text-foreground">Nenhum arquivo encontrado</h3>
          <p className="text-muted-foreground text-sm max-w-md mx-auto mt-1">
            {searchQuery || selectedCategory !== 'ALL' || selectedType !== 'ALL'
              ? 'Nenhum resultado corresponde aos filtros selecionados.'
              : 'Faça upload de manuais, scripts ou documentos para compartilhar com o setor.'}
          </p>
          <Button onClick={handleOpenUpload} className="mt-4">
            <Plus className="w-4 h-4 mr-2" />
            Upload de Arquivo
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {files.map((file) => (
            <Card 
              key={file.id} 
              className="group relative rounded-2xl border border-border/70 bg-card hover:border-primary/40 hover:shadow-md transition-all duration-200 p-4 flex flex-col justify-between h-[185px]"
            >
              {/* Top Row: Category Tag (Left) & Actions (Right: Edit, Delete) */}
              <div className="flex items-center justify-between gap-2">
                <Badge 
                  variant="outline" 
                  className="text-[11px] font-medium px-2 py-0.5 rounded-md border-border/70 text-muted-foreground bg-muted/30 truncate max-w-[150px]"
                >
                  {file.category}
                </Badge>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenEdit(file);
                    }}
                    className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                    title="Editar informações"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFileToDelete(file.id);
                    }}
                    className="p-1 rounded-md hover:bg-destructive/10 text-destructive/80 hover:text-destructive transition-colors"
                    title="Excluir arquivo"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Middle Row: Icon Box (Left) & Title/Size (Right) */}
              <div className="flex items-center gap-3 my-auto">
                <div 
                  onClick={() => handleDownload(file)}
                  className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 cursor-pointer group-hover:scale-105 transition-transform"
                  title="Baixar arquivo"
                >
                  {getFileIcon(file.fileType)}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 
                    onClick={() => handleDownload(file)}
                    className="font-semibold text-sm text-foreground hover:text-primary transition-colors truncate cursor-pointer leading-tight" 
                    title={file.name}
                  >
                    {file.name}
                  </h3>
                  <p className="text-xs text-muted-foreground truncate mt-0.5 font-mono">
                    {file.fileSize}
                    {file.description ? ` • ${file.description}` : ''}
                  </p>
                </div>
              </div>

              {/* Bottom Row: Action Button (Download) */}
              <div>
                <Button
                  variant="outline"
                  onClick={() => handleDownload(file)}
                  className="w-full h-9 rounded-xl text-xs font-medium flex items-center justify-center gap-2 border-border/70 hover:border-primary/50 hover:bg-primary/5 hover:text-primary transition-all"
                >
                  <span>Download</span>
                  <Download className="w-4 h-4" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Upload / Edit Dialog */}
      <Dialog open={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-primary" />
              {editingFile ? 'Editar Informações do Arquivo' : 'Upload de Arquivo'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 py-2">
            {!editingFile && (
              <div className="space-y-1.5">
                <Label>Selecionar Arquivo *</Label>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setSelectedFile(f);
                    if (f && !formName) {
                      setFormName(f.name);
                    }
                  }} 
                  className="hidden" 
                />

                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full border-dashed h-20 flex flex-col items-center justify-center gap-1.5 hover:bg-muted/50 text-xs"
                >
                  <UploadCloud className="w-6 h-6 text-primary" />
                  <span className="font-semibold">{selectedFile ? selectedFile.name : 'Clique para procurar arquivo no computador'}</span>
                  <span className="text-[10px] text-muted-foreground">PDF, Word, Excel, Scripts (.ps1, .bat), Diagramas, Imagens, etc.</span>
                </Button>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="file-name">Nome de Exibição</Label>
              <Input 
                id="file-name"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Ex: Manual de Telefonia Grandstream 2026"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label>Categoria *</Label>
                <Button 
                  type="button" 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => setIsCreatingNewCategory(!isCreatingNewCategory)}
                  className="h-6 text-xs text-primary p-0"
                >
                  {isCreatingNewCategory ? 'Escolher existente' : '+ Nova categoria'}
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
                    <SelectValue placeholder="Selecione a categoria" />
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
                        <SelectItem value="Documentos">Documentos</SelectItem>
                        <SelectItem value="Manuais">Manuais</SelectItem>
                        <SelectItem value="Scripts & Automação">Scripts & Automação</SelectItem>
                        <SelectItem value="Documentação">Documentação</SelectItem>
                        <SelectItem value="Assets & Mídia">Assets & Mídia</SelectItem>
                      </>
                    )}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="file-desc">Descrição / Observações (Opcional)</Label>
              <Textarea 
                id="file-desc"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Para que serve este documento, versão ou detalhes importantes..."
                className="h-20 text-sm"
              />
            </div>

            <DialogFooter className="pt-3">
              <Button type="button" variant="outline" onClick={closeDialog}>
                Cancelar
              </Button>
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                {createMutation.isPending || updateMutation.isPending ? 'Salvando...' : (editingFile ? 'Salvar Alterações' : 'Enviar Arquivo')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <ConfirmDialog 
        open={!!fileToDelete}
        onOpenChange={(open) => !open && setFileToDelete(null)}
        onConfirm={() => {
          if (fileToDelete) {
            deleteMutation.mutate(fileToDelete);
          }
        }}
        title="Excluir Arquivo"
        description="Tem certeza que deseja excluir permanentemente este arquivo do repositório compartilhado?"
        confirmText="Sim, Excluir"
        cancelText="Cancelar"
        variant="destructive"
      />
    </div>
  );
}
