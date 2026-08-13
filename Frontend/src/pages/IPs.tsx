import React, { useState } from "react";
import { Plus, Search, MoreHorizontal, Edit, Trash, Network as NetworkIcon, Copy, Check } from "lucide-react";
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
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function IPs() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingIp, setEditingIp] = useState<any>(null);
  const [customTypeMode, setCustomTypeMode] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [ipToDelete, setIpToDelete] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    ip: '',
    device: '',
    macAddress: '',
    branchId: '',
    typeId: '',
    typeName: ''
  });

  const { data: branches = [] } = useQuery({
    queryKey: ['branches'],
    queryFn: async () => {
      const res = await api.get('/admin/branches');
      return res.data;
    }
  });

  const { data: ipTypes = [] } = useQuery({
    queryKey: ['ip-types'],
    queryFn: async () => {
      const res = await api.get('/admin/ip-types');
      return res.data;
    }
  });

  const { data: ips = [], isLoading } = useQuery({
    queryKey: ['ips'],
    queryFn: async () => {
      const res = await api.get('/ips');
      return res.data;
    }
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => await api.post('/ips', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ips'] });
      toast.success("Endereço IP adicionado com sucesso!");
      setIsModalOpen(false);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "Erro ao adicionar IP");
    }
  });

  const updateMutation = useMutation({
    mutationFn: async (data: any) => await api.put(`/ips/${editingIp.id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ips'] });
      toast.success("Endereço IP atualizado!");
      setIsModalOpen(false);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "Erro ao atualizar IP");
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => await api.delete(`/ips/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ips'] });
      toast.success("IP deletado com sucesso.");
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingIp) {
      updateMutation.mutate(formData);
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleEdit = (ipEntry: any) => {
    setEditingIp(ipEntry);
    setFormData({
      ip: ipEntry.ip,
      device: ipEntry.device,
      macAddress: ipEntry.macAddress || '',
      branchId: ipEntry.branchId,
      typeId: ipEntry.typeId,
      typeName: ''
    });
    setIsModalOpen(true);
  };

  const openNewModal = () => {
    setEditingIp(null);
    setFormData({ ip: '', device: '', macAddress: '', branchId: '', typeId: '', typeName: '' });
    setIsModalOpen(true);
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success("Copiado com sucesso!");
    setTimeout(() => {
      setCopiedId(null);
    }, 2000);
  };

  const filteredIps = ips.filter((i: any) => 
    i.ip.toLowerCase().includes(searchTerm.toLowerCase()) ||
    i.device.toLowerCase().includes(searchTerm.toLowerCase()) ||
    i.branch.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    i.type.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Controle de IPs</h1>
          <p className="text-muted-foreground mt-2">Mapeamento de endereços IP da rede.</p>
        </div>
        <Button onClick={openNewModal} className="shrink-0">
          <Plus className="w-4 h-4 mr-2" />
          Novo IP
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <CardTitle>Listagem de IPs</CardTitle>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Buscar IP, dispositivo, filial..." 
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
                <TableHead>Endereço IP</TableHead>
                <TableHead>Dispositivo</TableHead>
                <TableHead>MAC Address</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Matriz / Filial</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    Carregando endereços IP...
                  </TableCell>
                </TableRow>
              ) : filteredIps.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    Nenhum IP encontrado.
                  </TableCell>
                </TableRow>
              ) : (
                filteredIps.map((ipEntry: any) => (
                  <TableRow key={ipEntry.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <NetworkIcon className="w-4 h-4 text-primary" />
                        <span className="font-mono">{ipEntry.ip}</span>
                        <Button variant="ghost" size="icon" className="h-6 w-6 ml-1" onClick={() => copyToClipboard(ipEntry.ip, ipEntry.id)} title="Copiar IP">
                          {copiedId === ipEntry.id ? (
                            <Check className="w-3 h-3 text-green-500" />
                          ) : (
                            <Copy className="w-3 h-3 text-muted-foreground" />
                          )}
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell>{ipEntry.device}</TableCell>
                    <TableCell className="font-mono text-sm text-muted-foreground">
                      {ipEntry.macAddress ? (
                        <div className="flex items-center gap-2">
                          {ipEntry.macAddress}
                          <Button variant="ghost" size="icon" className="h-6 w-6 ml-1 flex-shrink-0" onClick={() => copyToClipboard(ipEntry.macAddress, `mac-${ipEntry.id}`)} title="Copiar MAC">
                            {copiedId === `mac-${ipEntry.id}` ? (
                              <Check className="w-3 h-3 text-green-500" />
                            ) : (
                              <Copy className="w-3 h-3 text-muted-foreground" />
                            )}
                          </Button>
                        </div>
                      ) : (
                        '-'
                      )}
                    </TableCell>
                    <TableCell><Badge variant="outline">{ipEntry.type?.name}</Badge></TableCell>
                    <TableCell>{ipEntry.branch?.name}</TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleEdit(ipEntry)} className="cursor-pointer">
                            <Edit className="w-4 h-4 mr-2" /> Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setIpToDelete(ipEntry.id)} className="cursor-pointer text-destructive focus:bg-destructive/10">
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
              <DialogTitle>{editingIp ? 'Editar IP' : 'Novo IP'}</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-4 px-1 max-h-[60vh] overflow-y-auto">
              <div className="grid gap-2">
                <Label htmlFor="ip">Endereço IP</Label>
                <Input 
                  id="ip" 
                  value={formData.ip}
                  onChange={(e) => setFormData({...formData, ip: e.target.value})}
                  placeholder="ex: 192.168.1.100"
                  required 
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="device">Dispositivo (Nome/Descrição)</Label>
                <Input 
                  id="device" 
                  value={formData.device}
                  onChange={(e) => setFormData({...formData, device: e.target.value})}
                  required 
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="macAddress">MAC Address (Opcional)</Label>
                <Input 
                  id="macAddress" 
                  value={formData.macAddress}
                  onChange={(e) => setFormData({...formData, macAddress: e.target.value})}
                  placeholder="ex: 00:1A:2B:3C:4D:5E"
                />
              </div>
              <div className="grid gap-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="type">Tipo de Dispositivo</Label>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomTypeMode(!customTypeMode);
                      if (customTypeMode) {
                        setFormData({ ...formData, typeName: '' });
                      } else {
                        setFormData({ ...formData, typeId: '' });
                      }
                    }}
                    className="text-xs text-primary hover:underline"
                  >
                    {customTypeMode ? "Selecionar Existente" : "Criar Novo"}
                  </button>
                </div>
                {customTypeMode ? (
                  <Input
                    placeholder="Nome do novo tipo"
                    value={formData.typeName}
                    onChange={(e) => setFormData({...formData, typeName: e.target.value})}
                    required
                  />
                ) : (
                  <Select value={formData.typeId} onValueChange={(val) => setFormData({...formData, typeId: val})} required>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione o tipo" />
                    </SelectTrigger>
                    <SelectContent>
                      {ipTypes.map((t: any) => (
                        <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
              <div className="grid gap-2">
                <Label htmlFor="branch">Matriz / Filial</Label>
                <Select value={formData.branchId} onValueChange={(val) => setFormData({...formData, branchId: val})} required>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione a matriz/filial" />
                  </SelectTrigger>
                  <SelectContent>
                    {branches.map((b: any) => (
                      <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                {editingIp ? 'Salvar Alterações' : 'Adicionar IP'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirmação de Exclusão */}
      <ConfirmDialog
        open={!!ipToDelete}
        onOpenChange={(open) => !open && setIpToDelete(null)}
        title="Excluir Endereço IP"
        description="Tem certeza que deseja excluir este endereço IP cadastrado?"
        onConfirm={() => {
          if (ipToDelete) {
            deleteMutation.mutate(ipToDelete);
            setIpToDelete(null);
          }
        }}
      />
    </div>
  );
}
