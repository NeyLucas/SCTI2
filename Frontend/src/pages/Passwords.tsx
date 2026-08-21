import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, Search, Eye, Copy, MoreHorizontal, Lock as LockIcon, Edit, Trash, EyeOff, Check, FileText } from "lucide-react";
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
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function Passwords() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPwd, setEditingPwd] = useState<any>(null);
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showModalPassword, setShowModalPassword] = useState(false);
  const [notesPwd, setNotesPwd] = useState<any>(null);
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

  // Fetch Categories
  const { data: categories = [] } = useQuery({
    queryKey: ['password-categories'],
    queryFn: async () => {
      const res = await api.get('/password-categories');
      return res.data;
    }
  });

  // Fetch Passwords
  const { data: passwords = [], isLoading } = useQuery({
    queryKey: ['passwords'],
    queryFn: async () => {
      const res = await api.get('/passwords');
      return res.data;
    }
  });

  // Mutations
  const createMutation = useMutation({
    mutationFn: async (data: any) => await api.post('/passwords', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['passwords'] });
      toast.success("Credencial adicionada com sucesso!");
      setIsModalOpen(false);
    }
  });

  const updateMutation = useMutation({
    mutationFn: async (data: any) => await api.put(`/passwords/${editingPwd.id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['passwords'] });
      toast.success("Credencial atualizada!");
      setIsModalOpen(false);
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => await api.delete(`/passwords/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['passwords'] });
      toast.success("Credencial deletada com sucesso.");
    }
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success("Senha copiada para a área de transferência!");
    setTimeout(() => {
      setCopiedId(null);
    }, 2000);
  };

  const filteredPasswords = passwords.filter((p: any) => 
    p.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (p.url && p.url.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (p.username && p.username.toLowerCase().includes(searchTerm.toLowerCase())) ||
    p.category.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Senhas e Credenciais</h1>
          <p className="text-muted-foreground mt-2">Cofre de senhas seguro da equipe de TI.</p>
        </div>
        <Button onClick={openNewModal} className="shrink-0">
          <Plus className="w-4 h-4 mr-2" />
          Nova Credencial
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <CardTitle>Listagem de Senhas</CardTitle>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Buscar por título ou url..." 
                className="pl-9 w-full"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Título</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead>Usuário</TableHead>
                <TableHead>Senha</TableHead>
                <TableHead>Anotações</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                    Carregando senhas...
                  </TableCell>
                </TableRow>
              ) : filteredPasswords.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                    Nenhuma credencial encontrada.
                  </TableCell>
                </TableRow>
              ) : (
                filteredPasswords.map((pwd: any) => (
                  <TableRow key={pwd.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <LockIcon className="w-4 h-4 text-primary" />
                        <div>
                          {pwd.title}
                          {pwd.url && (
                            <div className="text-[10px] text-muted-foreground font-normal">
                              <a href={pwd.url} target="_blank" rel="noreferrer" className="hover:underline">{pwd.url}</a>
                            </div>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell><Badge variant="outline">{pwd.category?.name}</Badge></TableCell>
                    <TableCell className="text-muted-foreground">{pwd.username || '-'}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-mono bg-muted px-2 py-1 rounded text-sm w-32 truncate">
                          {showPasswords[pwd.id] ? pwd.password : '••••••••••••'}
                        </span>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => togglePasswordVisibility(pwd.id)} title={showPasswords[pwd.id] ? "Ocultar senha" : "Ver senha"}>
                          {showPasswords[pwd.id] ? <EyeOff className="w-3 h-3 text-muted-foreground" /> : <Eye className="w-3 h-3 text-muted-foreground" />}
                        </Button>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => copyToClipboard(pwd.password, pwd.id)} title="Copiar senha">
                          {copiedId === pwd.id ? (
                            <Check className="w-3 h-3 text-green-500" />
                          ) : (
                            <Copy className="w-3 h-3 text-muted-foreground" />
                          )}
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell>
                      {pwd.notes ? (
                        <div 
                          className="max-w-[150px] truncate cursor-pointer hover:text-primary transition-colors text-sm text-muted-foreground"
                          onClick={() => setNotesPwd(pwd)}
                          title="Clique para ler as anotações"
                        >
                          {pwd.notes}
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-sm">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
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
        </CardContent>
      </Card>

      {/* Modal de Criação / Edição */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <form onSubmit={handleSubmit} autoComplete="off">
            <DialogHeader>
              <DialogTitle>{editingPwd ? 'Editar Credencial' : 'Nova Credencial'}</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-4 px-1 max-h-[60vh] overflow-y-auto">
              <div className="grid gap-2">
                <Label htmlFor="title">Título / Sistema</Label>
                <Input 
                  id="title" 
                  value={formData.title}
                  onChange={(e) => setFormData({...formData, title: e.target.value})}
                  required 
                />
              </div>
              <div className="grid gap-2">
                <div className="flex justify-between items-center">
                  <Label htmlFor="category">Categoria</Label>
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
                <Label htmlFor="username">Usuário / Login (Opcional)</Label>
                <Input 
                  id="username" 
                  value={formData.username}
                  onChange={(e) => setFormData({...formData, username: e.target.value})}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="password">Senha</Label>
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
                <Label htmlFor="url">URL / Link (Opcional)</Label>
                <Input 
                  id="url" 
                  type="url"
                  value={formData.url}
                  onChange={(e) => setFormData({...formData, url: e.target.value})}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="notes">Anotações (Opcional)</Label>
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
                {editingPwd ? 'Salvar Alterações' : 'Adicionar Credencial'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal de Anotações */}
      <Dialog open={!!notesPwd} onOpenChange={(open) => !open && setNotesPwd(null)}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Anotações - {notesPwd?.title}</DialogTitle>
          </DialogHeader>
          <div className="py-4 text-sm whitespace-pre-wrap max-h-[60vh] overflow-y-auto">
            {notesPwd?.notes}
          </div>
          <DialogFooter>
            <Button onClick={() => setNotesPwd(null)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmação de Exclusão */}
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
    </div>
  );
}
