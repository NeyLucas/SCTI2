import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  Search, ExternalLink, Star, Plus, Globe, 
  Trash2, Edit3, Copy, Check, X, Bookmark, Sparkles 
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
import { quickLinkService, QuickLink } from "@/services/quickLinkService";

export function Links() {
  const queryClient = useQueryClient();

  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [favoriteOnly, setFavoriteOnly] = useState(false);

  // Dialog States
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingLink, setEditingLink] = useState<QuickLink | null>(null);
  const [linkToDelete, setLinkToDelete] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Form States
  const [formTitle, setFormTitle] = useState('');
  const [formUrl, setFormUrl] = useState('');
  const [formCategory, setFormCategory] = useState('Geral');
  const [isCreatingNewCategory, setIsCreatingNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formIsFavorite, setFormIsFavorite] = useState(false);

  // Fetch Links
  const { data: links = [], isLoading } = useQuery({
    queryKey: ['quick-links', searchQuery, selectedCategory, favoriteOnly],
    queryFn: () => quickLinkService.getLinks({
      search: searchQuery || undefined,
      category: selectedCategory !== 'ALL' ? selectedCategory : undefined,
      favoriteOnly: favoriteOnly || undefined,
    })
  });

  // Fetch Categories
  const { data: categories = [] } = useQuery({
    queryKey: ['quick-link-categories'],
    queryFn: () => quickLinkService.getCategories()
  });

  // Mutations
  const createMutation = useMutation({
    mutationFn: (data: Partial<QuickLink>) => quickLinkService.createLink(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quick-links'] });
      queryClient.invalidateQueries({ queryKey: ['quick-link-categories'] });
      toast.success('Link criado com sucesso!');
      closeDialog();
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || 'Erro ao criar link');
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<QuickLink> }) => 
      quickLinkService.updateLink(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quick-links'] });
      queryClient.invalidateQueries({ queryKey: ['quick-link-categories'] });
      toast.success('Link atualizado com sucesso!');
      closeDialog();
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || 'Erro ao atualizar link');
    }
  });

  const toggleFavoriteMutation = useMutation({
    mutationFn: (id: string) => quickLinkService.toggleFavorite(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quick-links'] });
    },
    onError: () => {
      toast.error('Erro ao alternar favorito');
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => quickLinkService.deleteLink(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quick-links'] });
      queryClient.invalidateQueries({ queryKey: ['quick-link-categories'] });
      toast.success('Link excluído com sucesso');
      setLinkToDelete(null);
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || 'Erro ao excluir link');
    }
  });

  const handleOpenCreate = () => {
    setEditingLink(null);
    setFormTitle('');
    setFormUrl('');
    setFormCategory(categories[0]?.name || 'Geral');
    setIsCreatingNewCategory(false);
    setNewCategoryName('');
    setFormDescription('');
    setFormIsFavorite(false);
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (link: QuickLink) => {
    setEditingLink(link);
    setFormTitle(link.title);
    setFormUrl(link.url);
    setFormCategory(link.category);
    setIsCreatingNewCategory(false);
    setNewCategoryName('');
    setFormDescription(link.description || '');
    setFormIsFavorite(link.isFavorite);
    setIsDialogOpen(true);
  };

  const closeDialog = () => {
    setIsDialogOpen(false);
    setEditingLink(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formTitle.trim()) {
      toast.error('Informe o título do link');
      return;
    }

    if (!formUrl.trim()) {
      toast.error('Informe a URL');
      return;
    }

    let normalizedUrl = formUrl.trim();
    if (!/^https?:\/\//i.test(normalizedUrl)) {
      normalizedUrl = `http://${normalizedUrl}`;
    }

    const finalCategory = isCreatingNewCategory && newCategoryName.trim()
      ? newCategoryName.trim()
      : (formCategory || 'Geral');

    const payload = {
      title: formTitle.trim(),
      url: normalizedUrl,
      category: finalCategory,
      description: formDescription.trim() || null,
      isFavorite: formIsFavorite,
    };

    if (editingLink) {
      updateMutation.mutate({ id: editingLink.id, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleCopyUrl = (e: React.MouseEvent, link: QuickLink) => {
    e.stopPropagation();
    navigator.clipboard.writeText(link.url);
    setCopiedId(link.id);
    toast.success('URL copiada!');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleOpenUrl = (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-gradient-to-r from-card via-card/80 to-primary/5 p-6 rounded-3xl border border-border shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
              <Globe className="w-5 h-5" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Links Úteis</h1>
          </div>
          <p className="text-muted-foreground mt-2 text-sm sm:text-base">
            Acesso rápido aos painéis administrativos, roteadores, sistemas e ferramentas web.
          </p>
        </div>
        <Button onClick={handleOpenCreate} className="shrink-0 shadow-md hover:shadow-primary/20">
          <Plus className="w-4 h-4 mr-2" />
          Novo Link
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-card/50 p-4 rounded-3xl border border-border shadow-sm">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          <Badge 
            variant={selectedCategory === 'ALL' && !favoriteOnly ? 'default' : 'outline'}
            onClick={() => { setSelectedCategory('ALL'); setFavoriteOnly(false); }}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-full cursor-pointer transition-all shrink-0 ${
              selectedCategory === 'ALL' && !favoriteOnly ? 'shadow-sm' : 'hover:bg-muted text-muted-foreground'
            }`}
          >
            Todos ({links.length})
          </Badge>
          <Badge 
            variant={favoriteOnly ? 'default' : 'outline'}
            onClick={() => { setFavoriteOnly(!favoriteOnly); }}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-full cursor-pointer transition-all shrink-0 gap-1 ${
              favoriteOnly ? 'bg-amber-500 hover:bg-amber-600 text-white' : 'hover:bg-muted text-muted-foreground'
            }`}
          >
            <Star className={`w-3 h-3 ${favoriteOnly ? 'fill-white' : 'fill-none'}`} />
            Favoritos
          </Badge>
          {categories.map((cat) => (
            <Badge 
              key={cat.name}
              variant={selectedCategory === cat.name && !favoriteOnly ? 'default' : 'outline'}
              onClick={() => { setSelectedCategory(cat.name); setFavoriteOnly(false); }}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-full cursor-pointer transition-all shrink-0 ${
                selectedCategory === cat.name && !favoriteOnly ? 'shadow-sm' : 'hover:bg-muted text-muted-foreground'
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
            placeholder="Buscar por título ou URL..." 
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
      ) : links.length === 0 ? (
        <div className="text-center py-16 px-4 bg-card/40 rounded-3xl border border-dashed border-border">
          <Bookmark className="w-12 h-12 mx-auto text-muted-foreground/40 mb-3" />
          <h3 className="text-lg font-semibold text-foreground">Nenhum link encontrado</h3>
          <p className="text-muted-foreground text-sm max-w-md mx-auto mt-1">
            {searchQuery || selectedCategory !== 'ALL' || favoriteOnly
              ? 'Tente ajustar sua busca ou selecionar outra categoria.'
              : 'Cadastre o primeiro link rápido para facilitar o acesso da equipe.'}
          </p>
          <Button onClick={handleOpenCreate} className="mt-4">
            <Plus className="w-4 h-4 mr-2" />
            Adicionar Link
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {links.map((link) => (
            <Card 
              key={link.id} 
              className="group relative rounded-2xl border border-border/70 bg-card hover:border-primary/40 hover:shadow-md transition-all duration-200 p-4 flex flex-col justify-between h-[185px]"
            >
              {/* Top Row: Category Tag (Left) & Actions (Right: Star, Edit, Delete) */}
              <div className="flex items-center justify-between gap-2">
                <Badge 
                  variant="outline" 
                  className="text-[11px] font-medium px-2 py-0.5 rounded-md border-border/70 text-muted-foreground bg-muted/30 truncate max-w-[150px]"
                >
                  {link.category}
                </Badge>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavoriteMutation.mutate(link.id);
                    }}
                    className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-amber-500 transition-colors"
                    title={link.isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                  >
                    <Star className={`w-4 h-4 ${link.isFavorite ? 'fill-amber-400 text-amber-400' : 'fill-none'}`} />
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenEdit(link);
                    }}
                    className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                    title="Editar link"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLinkToDelete(link.id);
                    }}
                    className="p-1 rounded-md hover:bg-destructive/10 text-destructive/80 hover:text-destructive transition-colors"
                    title="Excluir link"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Middle Row: Icon Box (Left) & Title/Description (Right) */}
              <div className="flex items-center gap-3 my-auto">
                <div 
                  onClick={() => handleOpenUrl(link.url)}
                  className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0 cursor-pointer group-hover:scale-105 transition-transform"
                  title="Abrir link"
                >
                  <ExternalLink className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 
                    onClick={() => handleOpenUrl(link.url)}
                    className="font-semibold text-sm text-foreground hover:text-primary transition-colors truncate cursor-pointer leading-tight" 
                    title={link.title}
                  >
                    {link.title}
                  </h3>
                  <p className="text-xs text-muted-foreground truncate mt-0.5">
                    {link.description || link.category}
                  </p>
                </div>
              </div>

              {/* Bottom Row: Standardized URL Bar with Copy Icon */}
              <div 
                onClick={() => handleOpenUrl(link.url)}
                className="w-full bg-muted/40 hover:bg-muted/70 border border-border/70 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs font-mono text-muted-foreground hover:text-foreground transition-all cursor-pointer"
                title="Clique para abrir o link"
              >
                <span className="truncate flex-1">
                  {link.url.replace(/^https?:\/\//i, '')}
                </span>
                <button
                  type="button"
                  onClick={(e) => handleCopyUrl(e, link)}
                  className="p-1 rounded hover:bg-background/80 text-muted-foreground hover:text-foreground shrink-0 transition-colors"
                  title="Copiar URL"
                >
                  {copiedId === link.id ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-primary" />
              {editingLink ? 'Editar Link Útil' : 'Novo Link Útil'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="link-title">Título do Link *</Label>
              <Input 
                id="link-title"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="Ex: Proxmox VE (Cluster Matriz)"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="link-url">URL / Endereço Web *</Label>
              <Input 
                id="link-url"
                value={formUrl}
                onChange={(e) => setFormUrl(e.target.value)}
                placeholder="Ex: https://192.168.0.5:8006 ou http://suporte.local"
                required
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
                  placeholder="Nome da nova categoria..."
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
                        <SelectItem value="Geral">Geral</SelectItem>
                        <SelectItem value="Monitoramento">Monitoramento</SelectItem>
                        <SelectItem value="Infraestrutura">Infraestrutura</SelectItem>
                        <SelectItem value="Sistemas">Sistemas</SelectItem>
                        <SelectItem value="Redes">Redes</SelectItem>
                      </>
                    )}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="link-desc">Descrição (Opcional)</Label>
              <Textarea 
                id="link-desc"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Breve descrição do que é este painel ou sistema..."
                className="h-20 text-sm"
              />
            </div>

            <div className="flex items-center space-x-2 pt-1">
              <Checkbox 
                id="link-fav" 
                checked={formIsFavorite} 
                onCheckedChange={(checked) => setFormIsFavorite(!!checked)} 
              />
              <Label htmlFor="link-fav" className="text-sm font-normal cursor-pointer">
                Destacar como favorito no topo
              </Label>
            </div>

            <DialogFooter className="pt-3">
              <Button type="button" variant="outline" onClick={closeDialog}>
                Cancelar
              </Button>
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                {createMutation.isPending || updateMutation.isPending ? 'Salvando...' : (editingLink ? 'Salvar Alterações' : 'Criar Link')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <ConfirmDialog 
        open={!!linkToDelete}
        onOpenChange={(open) => !open && setLinkToDelete(null)}
        onConfirm={() => {
          if (linkToDelete) {
            deleteMutation.mutate(linkToDelete);
          }
        }}
        title="Excluir Link Útil"
        description="Tem certeza que deseja excluir este link dos atalhos da equipe?"
        confirmText="Sim, Excluir"
        cancelText="Cancelar"
        variant="destructive"
      />
    </div>
  );
}
