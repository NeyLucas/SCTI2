import React, { useState } from "react";
import { Plus, Search, MoreHorizontal, Edit, Trash, Server, Folder, FileText, Copy, Check, Filter } from "lucide-react";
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
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DetailsModal } from "@/components/ui/details-modal";

export function Network() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingNetwork, setEditingNetwork] = useState<any>(null);
  const [notesNetwork, setNotesNetwork] = useState<any>(null);
  const [networkToDelete, setNetworkToDelete] = useState<string | null>(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedNetwork, setSelectedNetwork] = useState<any>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);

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

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success("Caminho copiado!");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const filteredNetworks = networks.filter((n: any) => 
    n.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    n.path.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Recursos de Rede</h1>
          <p className="text-sm text-muted-foreground mt-1">Mapeamento de servidores, pastas compartilhadas e diretórios.</p>
        </div>
        <Button onClick={openNewModal} className="w-full sm:w-auto shrink-0">
          <Plus className="w-4 h-4 mr-2" />
          Novo Recurso
        </Button>
      </div>

      {/* Barra de Filtros Avançados */}
      <div className="flex flex-col gap-3 bg-card p-3 rounded-lg border">
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nome ou caminho..."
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
            <span className="text-xs text-muted-foreground">Nenhum filtro adicional aplicável.</span>
            
            {searchTerm && (
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setSearchTerm("")}
                className="text-muted-foreground hover:text-foreground h-9 text-xs ml-auto"
              >
                Limpar pesquisa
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
                <TableHead>Nome do Recurso</TableHead>
                <TableHead>Caminho de Rede</TableHead>
                <TableHead className="hidden md:table-cell">Descrição</TableHead>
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
                  <TableRow 
                    key={n.id}
                    className="cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={(e) => {
                      const target = e.target as HTMLElement;
                      if (target.closest('button, a, input, [role="menuitem"], .no-row-click')) return;
                      setSelectedNetwork(n);
                      setDetailsModalOpen(true);
                    }}
                  >
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <Server className="w-4 h-4 text-primary" />
                        <span>{n.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-sm text-muted-foreground break-all" onClick={e => e.stopPropagation()}>
                      <div className="flex items-center gap-2">
                        <Folder className="w-3 h-3 flex-shrink-0" />
                        {n.path}
                        <Button variant="ghost" size="icon" className="h-6 w-6 ml-1 flex-shrink-0" onClick={(e) => { e.stopPropagation(); copyToClipboard(n.path, n.id); }} title="Copiar Caminho">
                          {copiedId === n.id ? (
                            <Check className="w-3 h-3 text-green-500" />
                          ) : (
                            <Copy className="w-3 h-3 text-muted-foreground" />
                          )}
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell" onClick={e => e.stopPropagation()}>
                      {n.description ? (
                        <div 
                          className="max-w-[200px] truncate cursor-pointer hover:text-primary transition-colors text-sm text-muted-foreground"
                          onClick={(e) => { e.stopPropagation(); setNotesNetwork(n); }}
                          title="Clique para ler a descrição completa"
                        >
                          {n.description}
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-sm">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right no-row-click" onClick={e => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleEdit(n)} className="cursor-pointer">
                            <Edit className="w-4 h-4 mr-2" /> Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setNetworkToDelete(n.id)} className="cursor-pointer text-destructive focus:bg-destructive/10">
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

      <ConfirmDialog
        open={!!networkToDelete}
        onOpenChange={(open) => !open && setNetworkToDelete(null)}
        title="Excluir Recurso de Rede"
        description="Tem certeza que deseja excluir este recurso / pasta de rede?"
        onConfirm={() => {
          if (networkToDelete) {
            deleteMutation.mutate(networkToDelete);
            setNetworkToDelete(null);
          }
        }}
      />

      {selectedNetwork && (
        <DetailsModal
          isOpen={detailsModalOpen}
          onClose={() => setDetailsModalOpen(false)}
          title={selectedNetwork.name}
          description="Recurso de Rede"
          details={[
            { 
              label: "Caminho de Rede", 
              value: (
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm break-all">{selectedNetwork.path}</span>
                  <Button variant="ghost" size="icon" className="h-6 w-6 ml-1 flex-shrink-0" onClick={() => copyToClipboard(selectedNetwork.path, selectedNetwork.id)} title="Copiar Caminho">
                    {copiedId === selectedNetwork.id ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3 text-muted-foreground" />}
                  </Button>
                </div>
              )
            },
            { label: "Descrição", value: selectedNetwork.description || "Nenhuma" }
          ]}
        />
      )}
    </div>
  );
}
