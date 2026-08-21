import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, Search, Eye, Copy, MoreHorizontal, Wifi as WifiIcon, Edit, Trash, EyeOff, Check, FileText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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

export function Wifi() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingWifi, setEditingWifi] = useState<any>(null);
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showModalPassword, setShowModalPassword] = useState(false);
  const [notesWifi, setNotesWifi] = useState<any>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const [wifiToDelete, setWifiToDelete] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    ssid: '',
    password: '',
    sector: '',
    notes: '',
    branchId: ''
  });

  // Fetch Branches
  const { data: branches = [] } = useQuery({
    queryKey: ['branches'],
    queryFn: async () => {
      const res = await api.get('/admin/branches');
      return res.data;
    }
  });

  // Fetch Wifis
  const { data: wifis = [], isLoading } = useQuery({
    queryKey: ['wifis'],
    queryFn: async () => {
      const res = await api.get('/wifi');
      return res.data;
    }
  });



  useEffect(() => {
    const viewId = searchParams.get('view');
    if (viewId && wifis.length > 0) {
      const w = wifis.find((w: any) => w.id === viewId);
      if (w) {
        setEditingWifi(w);
        setFormData({
          ssid: w.ssid,
          password: '',
          sector: w.sector,
          notes: w.notes || "",
          branchId: w.branchId
        });
        setIsModalOpen(true);
        searchParams.delete('view');
        setSearchParams(searchParams, { replace: true });
      }
    }
  }, [searchParams, wifis, setSearchParams]);

  // Mutations
  const createMutation = useMutation({
    mutationFn: async (data: any) => await api.post('/wifi', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wifis'] });
      toast.success("Rede Wi-Fi adicionada com sucesso!");
      setIsModalOpen(false);
    }
  });

  const updateMutation = useMutation({
    mutationFn: async (data: any) => await api.put(`/wifi/${editingWifi.id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wifis'] });
      toast.success("Rede Wi-Fi atualizada!");
      setIsModalOpen(false);
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => await api.delete(`/wifi/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wifis'] });
      toast.success("Rede deletada com sucesso.");
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingWifi) {
      updateMutation.mutate(formData);
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleEdit = (wifi: any) => {
    setEditingWifi(wifi);
    setFormData({
      ssid: wifi.ssid,
      password: '',
      sector: wifi.sector,
      notes: wifi.notes || '',
      branchId: wifi.branchId
    });
    setIsModalOpen(true);
  };

  const openNewModal = () => {
    setEditingWifi(null);
    setFormData({ ssid: '', password: '', sector: '', notes: '', branchId: '' });
    setIsModalOpen(true);
  };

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

  const filteredWifis = wifis.filter((w: any) => 
    w.ssid.toLowerCase().includes(searchTerm.toLowerCase()) ||
    w.sector.toLowerCase().includes(searchTerm.toLowerCase()) ||
    w.branch.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Redes Wi-Fi</h1>
          <p className="text-muted-foreground mt-2">Gerencie as senhas e acessos das redes sem fio.</p>
        </div>
        <Button onClick={openNewModal} className="shrink-0">
          <Plus className="w-4 h-4 mr-2" />
          Nova Rede
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <CardTitle>Listagem de Redes</CardTitle>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Pesquisar rede..." 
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
                <TableHead>Rede (SSID)</TableHead>
                <TableHead>Senha</TableHead>
                <TableHead>Setor / Área</TableHead>
                <TableHead>Matriz / Filial</TableHead>
                <TableHead>Observações</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    Carregando redes...
                  </TableCell>
                </TableRow>
              ) : filteredWifis.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    Nenhuma rede Wi-Fi encontrada.
                  </TableCell>
                </TableRow>
              ) : (
                filteredWifis.map((wifi: any) => (
                  <TableRow key={wifi.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <WifiIcon className="w-4 h-4 text-primary" />
                        {wifi.ssid}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-mono bg-muted px-2 py-1 rounded text-sm w-32 truncate">
                          {showPasswords[wifi.id] ? wifi.password : '••••••••••••'}
                        </span>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => togglePasswordVisibility(wifi.id)} title={showPasswords[wifi.id] ? "Ocultar senha" : "Ver senha"}>
                          {showPasswords[wifi.id] ? <EyeOff className="w-3 h-3 text-muted-foreground" /> : <Eye className="w-3 h-3 text-muted-foreground" />}
                        </Button>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => copyToClipboard(wifi.password, wifi.id)} title="Copiar senha">
                          {copiedId === wifi.id ? (
                            <Check className="w-3 h-3 text-green-500" />
                          ) : (
                            <Copy className="w-3 h-3 text-muted-foreground" />
                          )}
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell><Badge variant="outline">{wifi.sector}</Badge></TableCell>
                    <TableCell>{wifi.branch?.name}</TableCell>
                    <TableCell>
                      {wifi.notes ? (
                        <div 
                          className="max-w-[150px] truncate cursor-pointer hover:text-primary transition-colors text-sm text-muted-foreground flex items-center gap-2"
                          onClick={() => setNotesWifi(wifi)}
                          title="Clique para ler as observações"
                        >
                          <FileText className="w-3 h-3" />
                          {wifi.notes}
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
                          <DropdownMenuItem onClick={() => handleEdit(wifi)} className="cursor-pointer">
                            <Edit className="w-4 h-4 mr-2" /> Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setWifiToDelete(wifi.id)} className="cursor-pointer text-destructive focus:bg-destructive/10">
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
              <DialogTitle>{editingWifi ? 'Editar Rede Wi-Fi' : 'Nova Rede Wi-Fi'}</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="ssid">SSID (Nome da Rede)</Label>
                <Input 
                  id="ssid" 
                  value={formData.ssid}
                  onChange={(e) => setFormData({...formData, ssid: e.target.value})}
                  required 
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="password">Senha da Rede</Label>
                <Input 
                  id="password" 
                  value={formData.password}
                  onChange={(e) => setFormData({...formData, password: e.target.value})}
                  required={!editingWifi}
                  autoComplete="new-password"
                />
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
              <div className="grid gap-2">
                <Label htmlFor="sector">Setor (Ex: Visitantes, TI, Diretoria)</Label>
                <Input 
                  id="sector" 
                  value={formData.sector}
                  onChange={(e) => setFormData({...formData, sector: e.target.value})}
                  required 
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="notes">Observações (Opcional)</Label>
                <Textarea
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => setFormData({...formData, notes: e.target.value})}
                  placeholder="Informações adicionais..."
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                {editingWifi ? 'Salvar Alterações' : 'Adicionar Rede'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal de Observações */}
      <Dialog open={!!notesWifi} onOpenChange={(open) => !open && setNotesWifi(null)}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Observações - {notesWifi?.ssid}</DialogTitle>
          </DialogHeader>
          <div className="py-4 text-sm whitespace-pre-wrap max-h-[60vh] overflow-y-auto">
            {notesWifi?.notes}
          </div>
          <DialogFooter>
            <Button onClick={() => setNotesWifi(null)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmação de Exclusão */}
      <ConfirmDialog
        open={!!wifiToDelete}
        onOpenChange={(open) => !open && setWifiToDelete(null)}
        title="Excluir Rede Wi-Fi"
        description="Tem certeza que deseja excluir esta rede Wi-Fi?"
        onConfirm={() => {
          if (wifiToDelete) {
            deleteMutation.mutate(wifiToDelete);
            setWifiToDelete(null);
          }
        }}
      />
    </div>
  );
}
