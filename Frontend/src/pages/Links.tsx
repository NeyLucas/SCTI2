import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { atomicCache } from '@/lib/cacheUtils';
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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { quickLinkService, QuickLink } from "@/services/quickLinkService";
import { isValidUrl } from "@/lib/masks";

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

  // Query: Links (Chave estática para atomicCache e sincronização instantânea)
  const { data: links = [], isLoading } = useQuery({
    queryKey: ['quick-links'],
    queryFn: () => quickLinkService.getLinks(),
  });

  // Query: Categories
  const { data: categories = [] } = useQuery({
    queryKey: ['quick-links-categories'],
    queryFn: () => quickLinkService.getCategories(),
  });

  // Filtro no cliente para resposta instantânea na interface
  const filteredLinks = useMemo(() => {
    return links.filter((link) => {
      const matchesSearch = !search ||
        link.title.toLowerCase().includes(search.toLowerCase()) ||
        link.url.toLowerCase().includes(search.toLowerCase()) ||
        (link.description && link.description.toLowerCase().includes(search.toLowerCase())) ||
        (link.category?.name && link.category.name.toLowerCase().includes(search.toLowerCase()));
      const matchesCategory = selectedCategory === 'ALL' || link.categoryId === selectedCategory;
      const matchesFavorite = !favoriteOnly || link.isFavorite;
      return matchesSearch && matchesCategory && matchesFavorite;
    });
  }, [links, search, selectedCategory, favoriteOnly]);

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
    mutationFn: ({ id, data }: { id: string; data: Partial<QuickLink> }) => quickLinkService.updateLink(id, data),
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

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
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

    if (linkToEdit) {
      updateMutation.mutate({ id: linkToEdit.id, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleCopy = (e: React.MouseEvent, id: string, url: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    toast.success('Link copiado para a área de transferência!');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleOpenUrl = (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Globe className="w-8 h-8 text-primary" />
            Links Úteis
          </h1>
          <p className="text-muted-foreground mt-1">
            Acesso rápido aos painéis administrativos, roteadores, sistemas e ferramentas web.
          </p>
        </div>
        <Button className="w-full sm:w-auto shrink-0" onClick={() => handleOpenDialog()}>
          <Plus className="w-4 h-4 mr-2" />
          Novo Link
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
          <Input 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar por título, URL ou descrição..."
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

      {/* Grid of Links */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-[148px] rounded-2xl bg-card/60 animate-pulse border border-border" />
          ))}
        </div>
      ) : filteredLinks.length === 0 ? (
        <div className="py-16 text-center bg-card/40 rounded-3xl border border-dashed border-border flex flex-col items-center justify-center p-6">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-3">
            <Globe className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-foreground">Nenhum link encontrado</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm">
            {search || selectedCategory !== 'ALL' || favoriteOnly
              ? "Nenhum link corresponde aos filtros selecionados."
              : "Cadastre links úteis e portais de acesso frequente para a equipe."}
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
          {filteredLinks.map((link) => (
            <Card 
              key={link.id}
              className="group relative rounded-2xl border border-border/70 bg-card hover:border-primary/40 hover:shadow-md transition-all duration-200 p-3.5 flex flex-col justify-between gap-2.5 h-[148px]"
            >
              {/* 1. Header: Tag (Left) & Actions (Right) */}
              <div className="flex items-center justify-between gap-2">
                <Badge variant="outline" className="text-[11px] font-medium px-2 py-0.5 rounded-md border-border/70 text-muted-foreground bg-muted/30 truncate max-w-[130px]">
                  {link.category?.name || 'Geral'}
                </Badge>
                
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => toggleFavoriteMutation.mutate(link.id)}
                    title={link.isFavorite ? "Remover dos favoritos" : "Favoritar"}
                    className={`p-1 rounded-md transition-colors ${
                      link.isFavorite 
                        ? "text-amber-400 hover:text-amber-500" 
                        : "text-muted-foreground/60 hover:text-amber-400"
                    }`}
                  >
                    <Star className={`w-4 h-4 ${link.isFavorite ? "fill-amber-400" : ""}`} />
                  </button>

                  <button
                    onClick={() => handleOpenDialog(link)}
                    title="Editar link"
                    className="p-1 rounded-md text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => setLinkToDelete(link.id)}
                    title="Excluir link"
                    className="p-1 rounded-md text-muted-foreground hover:text-destructive transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* 2. Middle Row: Icon (Left) & Title/Subtitle (Right) */}
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                  <Globe className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 
                    onClick={() => handleOpenUrl(link.url)}
                    className="font-semibold text-sm text-foreground hover:text-primary transition-colors cursor-pointer truncate leading-tight"
                    title={link.title}
                  >
                    {link.title}
                  </h3>
                  <p className="text-xs text-muted-foreground truncate mt-0.5" title={link.description || link.url}>
                    {link.description || link.url.replace(/^https?:\/\//, '')}
                  </p>
                </div>
              </div>

              {/* 3. Bottom Row: Standard URL Box */}
              <div 
                onClick={() => handleOpenUrl(link.url)}
                className="w-full bg-muted/40 hover:bg-primary/10 border border-border/60 hover:border-primary/30 rounded-xl px-2.5 py-1.5 flex items-center justify-between cursor-pointer transition-colors group/url"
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
                  className="p-1 text-muted-foreground hover:text-foreground hover:bg-background rounded-md transition-colors shrink-0"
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

      {/* Dialog: Create / Edit */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Globe className="w-5 h-5 text-primary" />
              {linkToEdit ? "Editar Link Útil" : "Adicionar Novo Link"}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4 py-2">
            <div>
              <Label htmlFor="link-title" className="text-xs font-semibold">
                Título do Link <span className="text-destructive">*</span>
              </Label>
              <Input
                id="link-title"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="Ex: Roteador Matriz, GLPI, Protheus..."
                className="mt-1 rounded-xl"
                required
              />
            </div>

            <div>
              <Label htmlFor="link-url" className="text-xs font-semibold">
                Endereço URL <span className="text-destructive">*</span>
              </Label>
              <Input
                id="link-url"
                value={formUrl}
                onChange={(e) => setFormUrl(e.target.value)}
                placeholder="https://exemplo.com ou 192.168.1.1"
                className="mt-1 rounded-xl font-mono text-sm"
                required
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
              <Label htmlFor="link-desc" className="text-xs font-semibold">
                Descrição ou Instrução (Opcional)
              </Label>
              <Textarea
                id="link-desc"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Breve resumo sobre o que este link acessa..."
                rows={2}
                className="mt-1 rounded-xl text-sm resize-none"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="is-fav"
                checked={formIsFavorite}
                onChange={(e) => setFormIsFavorite(e.target.checked)}
                className="rounded text-primary focus:ring-primary h-4 w-4"
              />
              <Label htmlFor="is-fav" className="text-xs cursor-pointer font-medium">
                Fixar este link nos Favoritos ⭐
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
                {createMutation.isPending || updateMutation.isPending ? "Salvando..." : "Salvar Link"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirm Delete */}
      <ConfirmDialog
        open={!!linkToDelete}
        onOpenChange={(open) => !open && setLinkToDelete(null)}
        onConfirm={() => linkToDelete && deleteMutation.mutate(linkToDelete)}
        title="Excluir Link Útil"
        description="Tem certeza que deseja excluir este link rápido? Esta ação não pode ser desfeita."
      />
    </div>
  );
}
