import React, { useState } from "react";
import { Plus, Search, MoreHorizontal, Edit, Trash, Server, Folder, FileText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { toast } from "sonner";

export function Network() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingNetwork, setEditingNetwork] = useState<any>(null);
  const [notesNetwork, setNotesNetwork] = useState<any>(null);

  const [formData, setFormData] = useState({
    name: '',
    path: '',
    description: ''
  });

  const { data: networks = [], isLoading } = useQuery({
    queryKey: ['networks'],
    queryFn: async () => {
      const res = await api.get('/network');
      return res.data;
    }
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => await api.post('/network', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['networks'] });
      toast.success("Recurso de rede adicionado!");
      setIsModalOpen(false);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "Erro ao adicionar recurso");
    }
  });

  const updateMutation = useMutation({
    mutationFn: async (data: any) => await api.put(`/network/${editingNetwork.id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['networks'] });
      toast.success("Recurso de rede atualizado!");
      setIsModalOpen(false);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "Erro ao atualizar recurso");
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => await api.delete(`/network/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['networks'] });
      toast.success("Recurso de rede deletado.");
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingNetwork) {
      updateMutation.mutate(formData);
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleEdit = (networkEntry: any) => {
    setEditingNetwork(networkEntry);
    setFormData({
      name: networkEntry.name,
      path: networkEntry.path,
      description: networkEntry.description || ''
    });
    setIsModalOpen(true);
  };

  const openNewModal = () => {
    setEditingNetwork(null);
    setFormData({ name: '', path: '', description: '' });
    setIsModalOpen(true);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Caminho copiado!");
  };

  const filteredNetworks = networks.filter((n: any) => 
    n.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    n.path.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Recursos de Rede</h1>
          <p className="text-muted-foreground mt-2">Mapeamento de servidores, pastas compartilhadas e diretórios.</p>
        </div>
        <Button onClick={openNewModal} className="shrink-0">
          <Plus className="w-4 h-4 mr-2" />
          Novo Recurso
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <CardTitle>Listagem de Recursos</CardTitle>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Buscar por nome ou caminho..." 
                className="pl-9 bg-muted/50 w-full"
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
                <TableHead>Nome do Recurso</TableHead>
                <TableHead>Caminho de Rede</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={3} className="text-center py-8 text-muted-foreground">
                    Carregando recursos de rede...
                  </TableCell>
                </TableRow>
              ) : filteredNetworks.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="text-center py-8 text-muted-foreground">
                    Nenhum recurso encontrado.
                  </TableCell>
                </TableRow>
              ) : (
                filteredNetworks.map((n: any) => (
                  <TableRow key={n.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <Server className="w-4 h-4 text-primary" />
                        <span>{n.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-sm text-muted-foreground break-all cursor-pointer hover:text-primary transition-colors" onClick={() => copyToClipboard(n.path)} title="Clique para copiar">
                      <div className="flex items-center gap-2">
                        <Folder className="w-3 h-3 flex-shrink-0" />
                        {n.path}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {n.description && (
                            <DropdownMenuItem onClick={() => setNotesNetwork(n)} className="cursor-pointer">
                              <FileText className="w-4 h-4 mr-2" /> Ver Descrição
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem onClick={() => handleEdit(n)} className="cursor-pointer">
                            <Edit className="w-4 h-4 mr-2" /> Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => {
                            if(confirm('Tem certeza que deseja excluir este recurso?')) deleteMutation.mutate(n.id)
                          }} className="cursor-pointer text-destructive focus:bg-destructive/10">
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

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <form onSubmit={handleSubmit} autoComplete="off">
            <DialogHeader>
              <DialogTitle>{editingNetwork ? 'Editar Recurso' : 'Novo Recurso'}</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-4 px-1 max-h-[60vh] overflow-y-auto">
              <div className="grid gap-2">
                <Label htmlFor="name">Nome do Recurso</Label>
                <Input 
                  id="name" 
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  placeholder="ex: Pasta Financeiro"
                  required 
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="path">Caminho de Rede</Label>
                <Input 
                  id="path" 
                  value={formData.path}
                  onChange={(e) => setFormData({...formData, path: e.target.value})}
                  placeholder="ex: \\192.168.1.5\Financeiro"
                  required 
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="description">Descrição (Opcional)</Label>
                <Input 
                  id="description" 
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  placeholder="Informações adicionais..."
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                {editingNetwork ? 'Salvar Alterações' : 'Adicionar Recurso'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal de Descrição */}
      <Dialog open={!!notesNetwork} onOpenChange={(open) => !open && setNotesNetwork(null)}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Descrição - {notesNetwork?.name}</DialogTitle>
          </DialogHeader>
          <div className="py-4 text-sm whitespace-pre-wrap max-h-[60vh] overflow-y-auto">
            {notesNetwork?.description}
          </div>
          <DialogFooter>
            <Button onClick={() => setNotesNetwork(null)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
