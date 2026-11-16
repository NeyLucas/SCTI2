import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, Search, Eye, Copy, MoreVertical, Lock as LockIcon, Edit, Trash, EyeOff, Check, FileText, Filter, ExternalLink } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { atomicCache } from "@/lib/cacheUtils";
import { toast } from "sonner";
import { copyToClipboard } from "@/lib/clipboard";
import { DataTablePagination, usePagination } from "@/components/common/DataTablePagination";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DetailsModal } from "@/components/ui/details-modal";
import { isValidUrl } from "@/lib/masks";

export function Passwords() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPwd, setEditingPwd] = useState<any>(null);
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showModalPassword, setShowModalPassword] = useState(false);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedPassword, setSelectedPassword] = useState<any>(null);
  const [pwdToDelete, setPwdToDelete] = useState<string | null>(null);

  const [customCategoryMode, setCustomCategoryMode] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");

  const [formData, setFormData] = useState({
    title: '',
    username: '',
    password: '',
    url: '',
    notes: '',
    categoryId: ''
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['password-categories'],
    queryFn: async () => {
      const res = await api.get('/password-categories');
      return res.data;
    }
  });

  const { data: passwords = [], isLoading } = useQuery({
    queryKey: ['passwords'],
    queryFn: async () => {
      const res = await api.get('/passwords');
      return res.data;
    }
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await api.post('/passwords', data);
      return res.data;
    },
    onSuccess: (newItem) => {
      if (newItem) {
        atomicCache.addItem(queryClient, ['passwords'], newItem);
      } else {
        queryClient.invalidateQueries({ queryKey: ['passwords'] });
      }
      toast.success("Credencial adicionada com sucesso!");
      setIsModalOpen(false);
    }
  });

  const updateMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await api.put(`/passwords/${editingPwd.id}`, data);
      return res.data || { ...editingPwd, ...data };
    },
    onSuccess: (updatedItem) => {
      atomicCache.updateItem(queryClient, ['passwords'], updatedItem);
      toast.success("Credencial atualizada!");
      setIsModalOpen(false);
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/passwords/${id}`);
      return id;
    },
    onSuccess: (deletedId) => {
      atomicCache.removeItem(queryClient, ['passwords'], deletedId);
      toast.success("Credencial deletada com sucesso.");
    }
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.url.trim() && !isValidUrl(formData.url.trim())) {
      toast.error("URL inválida! Deve começar com http:// ou https://");
      return;
    }

    let finalCategoryId = formData.categoryId;

    if (customCategoryMode && newCategoryName.trim()) {
      try {
        const res = await api.post('/password-categories', { name: newCategoryName.trim() });
        finalCategoryId = res.data.id;
      } catch (err) {
        toast.error("Erro ao criar a nova categoria.");
        return;
      }
    }

    const payload = { ...formData, categoryId: finalCategoryId };

    if (editingPwd) {
      updateMutation.mutate(payload);
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleEdit = (pwd: any) => {
    setEditingPwd(pwd);
    setFormData({
      title: pwd.title,
      username: pwd.username || '',
      password: pwd.password,
      url: pwd.url || '',
      notes: pwd.notes || '',
      categoryId: pwd.categoryId
    });
    setCustomCategoryMode(false);
    setNewCategoryName("");
    setIsModalOpen(true);
  };

  const openNewModal = () => {
    setEditingPwd(null);
    setFormData({ title: '', username: '', password: '', url: '', notes: '', categoryId: '' });
    setCustomCategoryMode(false);
    setNewCategoryName("");
    setIsModalOpen(true);
  };

  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    const viewId = searchParams.get('view');
    if (viewId && passwords.length > 0) {
      const pwd = passwords.find((p: any) => p.id === viewId);
      if (pwd) {
        setEditingPwd(pwd);
        setFormData({
          title: pwd.title,
          username: pwd.username || "",
          password: pwd.password,
          url: pwd.url || "",
          notes: pwd.notes || "",
          categoryId: pwd.categoryId
        });
        setIsModalOpen(true);
        searchParams.delete('view');
        setSearchParams(searchParams, { replace: true });
      }
    }
  }, [searchParams, passwords, setSearchParams]);

  const togglePasswordVisibility = (id: string) => {
    setShowPasswords(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopy = async (text: string, id: string, message = "Copiado com sucesso!") => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedId(id);
      toast.success(message);
      setTimeout(() => {
        setCopiedId(null);
      }, 2000);
    } else {
      toast.error("Erro ao copiar para a área de transferência.");
    }
  };

  const filteredPasswords = passwords.filter((p: any) => {
    const matchesSearch = 
      p.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.url && p.url.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (p.username && p.username.toLowerCase().includes(searchTerm.toLowerCase())) ||
      p.category.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = categoryFilter === "ALL" || p.categoryId === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const {
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedPasswords,
  } = usePagination(filteredPasswords, 10);

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Senhas e Credenciais</h1>
        </div>
        <Button onClick={openNewModal} className="w-full sm:w-auto shrink-0">
          <Plus className="w-4 h-4 mr-2" />
          Nova Credencial
        </Button>
      </div>

      {/* Barra de Filtros Avançados */}
      <div className="flex flex-col gap-3 bg-card p-3 rounded-lg border">
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por título ou url..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 w-full h-9 text-xs"
            />
          </div>
          <Button 
            variant="outline" 
            size="sm" 
            className="h-9 text-xs flex items-center gap-2 shrink-0"
            onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
          >
            <Filter className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Filtros Avançados</span>
          </Button>
        </div>

        {showAdvancedFilters && (
          <div className="flex flex-wrap items-center gap-3 animate-in slide-in-from-top-2 pt-1">
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="flex-1 min-w-[150px] h-9 text-xs bg-background">
                <SelectValue placeholder="Categoria" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todas as Categorias</SelectItem>
                {categories.map((c: any) => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            {(searchTerm || categoryFilter !== "ALL") && (
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => {
                  setSearchTerm("");
                  setCategoryFilter("ALL");
                }}
                className="text-muted-foreground hover:text-foreground h-9 text-xs"
              >
                Limpar filtros
              </Button>
            )}
          </div>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Título</TableHead>
                <TableHead className="hidden md:table-cell">Link</TableHead>
                <TableHead className="hidden sm:table-cell">Categoria</TableHead>
                <TableHead>Usuário</TableHead>
                <TableHead>Senha</TableHead>
                <TableHead className="hidden lg:table-cell">Anotações</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    Carregando senhas...
                  </TableCell>
                </TableRow>
              ) : filteredPasswords.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    Nenhuma credencial encontrada.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedPasswords.map((pwd: any) => (
                  <TableRow 
                    key={pwd.id}
                    className="cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={(e) => {
                      const target = e.target as HTMLElement;
                      if (target.closest('button, a, input, [role="menuitem"], .no-row-click')) return;
                      setSelectedPassword(pwd);
                      setDetailsModalOpen(true);
                    }}
                  >
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <LockIcon className="w-4 h-4 text-primary shrink-0" />
                        <div>
                          {pwd.title}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell" onClick={e => e.stopPropagation()}>
                      {pwd.url ? (
                        <div className="flex items-center gap-1.5 max-w-[200px]">
                          <a 
                            href={pwd.url.startsWith('http://') || pwd.url.startsWith('https://') ? pwd.url : `https://${pwd.url}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-primary hover:underline truncate inline-flex items-center gap-1 max-w-[150px]"
                            title={pwd.url}
                          >
                            <span className="truncate">{pwd.url.replace(/^https?:\/\//i, '')}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 shrink-0"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopy(pwd.url, `url-${pwd.id}`, "Link copiado!");
                            }}
                            title="Copiar link"
                          >
                            {copiedId === `url-${pwd.id}` ? (
                              <Check className="w-3 h-3 text-emerald-500" />
                            ) : (
                              <Copy className="w-3 h-3 text-muted-foreground" />
                            )}
                          </Button>
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-xs">-</span>
                      )}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell"><Badge variant="outline">{pwd.category?.name}</Badge></TableCell>
                    <TableCell onClick={e => e.stopPropagation()}>
                      {pwd.username ? (
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-medium text-foreground truncate max-w-[140px]" title={pwd.username}>
                            {pwd.username}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 shrink-0"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopy(pwd.username, `user-${pwd.id}`, "Usuário copiado!");
                            }}
                            title="Copiar usuário"
                          >
                            {copiedId === `user-${pwd.id}` ? (
                              <Check className="w-3 h-3 text-emerald-500" />
                            ) : (
                              <Copy className="w-3 h-3 text-muted-foreground" />
                            )}
                          </Button>
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-xs">-</span>
                      )}
                    </TableCell>
                    <TableCell onClick={e => e.stopPropagation()}>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono bg-muted px-2 py-1 rounded text-sm w-32 truncate">
                          {showPasswords[pwd.id] ? pwd.password : '••••••••••••'}
                        </span>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-6 w-6 shrink-0" 
                          onClick={(e) => { e.stopPropagation(); togglePasswordVisibility(pwd.id); }}
                          title={showPasswords[pwd.id] ? "Ocultar senha" : "Ver senha"}
                        >
                          {showPasswords[pwd.id] ? <EyeOff className="w-3 h-3 text-muted-foreground" /> : <Eye className="w-3 h-3 text-muted-foreground" />}
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-6 w-6 shrink-0" 
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCopy(pwd.password, `pwd-${pwd.id}`, "Senha copiada para a área de transferência!");
                          }}
                          title="Copiar senha"
                        >
                          {copiedId === `pwd-${pwd.id}` ? (
                            <Check className="w-3 h-3 text-emerald-500" />
                          ) : (
                            <Copy className="w-3 h-3 text-muted-foreground" />
                          )}
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      <div className="max-w-[200px] truncate text-xs text-muted-foreground">
                        {pwd.notes || '-'}
                      </div>
                    </TableCell>
                    <TableCell className="text-right no-row-click" onClick={e => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreVertical className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => { setSelectedPassword(pwd); setDetailsModalOpen(true); }} className="cursor-pointer">
                            <FileText className="w-4 h-4 mr-2" /> Detalhes
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleEdit(pwd)} className="cursor-pointer">
                            <Edit className="w-4 h-4 mr-2" /> Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setPwdToDelete(pwd.id)} className="cursor-pointer text-destructive focus:bg-destructive/10">
                            <Trash className="w-4 h-4 mr-2" /> Excluir
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          <DataTablePagination
            currentPage={currentPage}
            totalPages={totalPages}
            pageSize={pageSize}
            totalItems={totalItems}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
            itemLabel="credenciais"
          />
        </CardContent>
      </Card>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <form onSubmit={handleSubmit} autoComplete="off">
            <DialogHeader>
              <DialogTitle>{editingPwd ? 'Editar Credencial' : 'Nova Credencial'}</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-4 px-1 max-h-[60vh] overflow-y-auto">
              <div className="grid gap-2">
                <Label htmlFor="title">Título / Sistema <span className="text-destructive ml-0.5">*</span></Label>
                <Input 
                  id="title" 
                  value={formData.title}
                  onChange={(e) => setFormData({...formData, title: e.target.value})}
                  required 
                />
              </div>
              <div className="grid gap-2">
                <div className="flex justify-between items-center">
                  <Label htmlFor="category">Categoria <span className="text-destructive ml-0.5">*</span></Label>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomCategoryMode(!customCategoryMode);
                      if (!customCategoryMode) {
                        setFormData({...formData, categoryId: ''});
                      } else {
                        setNewCategoryName('');
                      }
                    }}
                    className="text-xs text-primary hover:underline"
                  >
                    {customCategoryMode ? "Selecionar Existente" : "Criar Nova"}
                  </button>
                </div>
                
                {customCategoryMode ? (
                  <Input 
                    placeholder="Nome da nova categoria..." 
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    required
                  />
                ) : (
                  <Select value={formData.categoryId} onValueChange={(val) => setFormData({...formData, categoryId: val})} required>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione a categoria" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((c: any) => (
                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
              <div className="grid gap-2">
                <Label htmlFor="username">Usuário / Login</Label>
                <Input 
                  id="username" 
                  value={formData.username}
                  onChange={(e) => setFormData({...formData, username: e.target.value})}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="password">Senha <span className="text-destructive ml-0.5">*</span></Label>
                <div className="relative">
                  <Input 
                    id="password" 
                    type={showModalPassword ? "text" : "password"}
                    value={formData.password}
                    onChange={(e) => setFormData({...formData, password: e.target.value})}
                    required 
                    autoComplete="new-password"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                    onClick={() => setShowModalPassword(!showModalPassword)}
                  >
                    {showModalPassword ? <EyeOff className="h-4 w-4 text-muted-foreground" /> : <Eye className="h-4 w-4 text-muted-foreground" />}
                  </Button>
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="url">URL / Link</Label>
                <Input 
                  id="url" 
                  type="url"
                  value={formData.url}
                  onChange={(e) => setFormData({...formData, url: e.target.value})}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="notes">Anotações</Label>
                <Textarea 
                  id="notes" 
                  value={formData.notes}
                  onChange={(e) => setFormData({...formData, notes: e.target.value})}
                  rows={3}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!pwdToDelete}
        onOpenChange={(open) => !open && setPwdToDelete(null)}
        title="Excluir Credencial"
        description="Tem certeza que deseja excluir esta credencial?"
        onConfirm={() => {
          if (pwdToDelete) {
            deleteMutation.mutate(pwdToDelete);
            setPwdToDelete(null);
          }
        }}
      />

      {selectedPassword && (
        <DetailsModal
          isOpen={detailsModalOpen}
          onClose={() => setDetailsModalOpen(false)}
          title={selectedPassword.title}
          description={selectedPassword.category?.name}
          details={[
            { label: "Usuário/Email", value: selectedPassword.username || "Nenhum" },
            { 
              label: "Senha", 
              value: (
                <div className="flex items-center gap-2">
                  <span>{showPasswords[selectedPassword.id] ? selectedPassword.password : '••••••••'}</span>
                  <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => togglePasswordVisibility(selectedPassword.id)}>
                    {showPasswords[selectedPassword.id] ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-6 w-6" 
                    onClick={() => handleCopy(selectedPassword.password, `details-${selectedPassword.id}`, "Senha copiada para a área de transferência!")}
                    title="Copiar senha"
                  >
                    {copiedId === `details-${selectedPassword.id}` ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                  </Button>
                </div>
              )
            },
            { 
              label: "URL/Sistema", 
              value: selectedPassword.url ? (
                <a 
                  href={selectedPassword.url.startsWith('http://') || selectedPassword.url.startsWith('https://') ? selectedPassword.url : `https://${selectedPassword.url}`} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="text-primary hover:underline inline-flex items-center gap-1"
                >
                  {selectedPassword.url}
                  <ExternalLink className="w-3 h-3 inline" />
                </a>
              ) : "Nenhuma" 
            },
            { label: "Anotações", value: selectedPassword.notes || "Sem anotações" },
          ]}
        />
      )}
    </div>
  );
}
