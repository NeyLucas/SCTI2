import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, Search, Eye, Copy, MoreHorizontal, Wifi as WifiIcon, Edit, Trash, EyeOff, Check, FileText, Filter } from "lucide-react";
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
import { DetailsModal } from "@/components/ui/details-modal";
import { copyToClipboard as copyToClipboardUtil } from "@/lib/clipboard";
import { DataTablePagination, usePagination } from "@/components/common/DataTablePagination";

export function Wifi() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [branchFilter, setBranchFilter] = useState("ALL");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingWifi, setEditingWifi] = useState<any>(null);
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showModalPassword, setShowModalPassword] = useState(false);
  const [notesWifi, setNotesWifi] = useState<any>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const [wifiToDelete, setWifiToDelete] = useState<string | null>(null);
  
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedWifi, setSelectedWifi] = useState<any>(null);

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

  const copyToClipboard = async (text: string, id: string) => {
    const ok = await copyToClipboardUtil(text);
    if (ok) {
      setCopiedId(id);
      toast.success("Senha copiada para a área de transferência!");
      setTimeout(() => {
        setCopiedId(null);
      }, 2000);
    } else {
      toast.error("Erro ao copiar para a área de transferência.");
    }
  };

  const filteredWifis = wifis.filter((w: any) => {
    const matchesSearch = 
      w.ssid.toLowerCase().includes(searchTerm.toLowerCase()) ||
      w.sector.toLowerCase().includes(searchTerm.toLowerCase()) ||
      w.branch.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesBranch = branchFilter === "ALL" || w.branchId === branchFilter;
    return matchesSearch && matchesBranch;
  });

  const {
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedWifis,
  } = usePagination(filteredWifis, 10);

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Redes Wi-Fi</h1>
        </div>
        <Button onClick={openNewModal} className="w-full sm:w-auto shrink-0">
          <Plus className="w-4 h-4 mr-2" />
          Nova Rede
        </Button>
      </div>

      {/* Barra de Filtros Avançados */}
      <div className="flex flex-col gap-3 bg-card p-3 rounded-lg border">
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Pesquisar rede..."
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
            <Select value={branchFilter} onValueChange={setBranchFilter}>
              <SelectTrigger className="flex-1 min-w-[150px] h-9 text-xs bg-background">
                <SelectValue placeholder="Filial" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todas as Filiais</SelectItem>
                {branches.map((b: any) => (
                  <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            {(searchTerm || branchFilter !== "ALL") && (
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => {
                  setSearchTerm("");
                  setBranchFilter("ALL");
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
                <TableHead>SSID</TableHead>
                <TableHead>Senha</TableHead>
                <TableHead className="hidden sm:table-cell">Setor / Área</TableHead>
                <TableHead className="hidden md:table-cell">Matriz / Filial</TableHead>
                <TableHead className="hidden lg:table-cell">Observações</TableHead>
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
                paginatedWifis.map((wifi: any) => (
                  <TableRow 
                    key={wifi.id}
                    className="cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={(e) => {
                      const target = e.target as HTMLElement;
                      if (target.closest('button, a, input, [role="menuitem"], .no-row-click')) return;
                      setSelectedWifi(wifi);
                      setDetailsModalOpen(true);
                    }}
                  >
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <WifiIcon className="w-4 h-4 text-primary" />
                        {wifi.ssid}
                      </div>
                    </TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-2">
                        <span className="font-mono bg-muted px-2 py-1 rounded text-sm w-32 truncate">
                          {showPasswords[wifi.id] ? wifi.password : '••••••••••••'}
                        </span>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); togglePasswordVisibility(wifi.id); }} title={showPasswords[wifi.id] ? "Ocultar senha" : "Ver senha"}>
                          {showPasswords[wifi.id] ? <EyeOff className="w-3 h-3 text-muted-foreground" /> : <Eye className="w-3 h-3 text-muted-foreground" />}
                        </Button>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); copyToClipboard(wifi.password, wifi.id); }} title="Copiar senha">
                          {copiedId === wifi.id ? (
                            <Check className="w-3 h-3 text-green-500" />
                          ) : (
                            <Copy className="w-3 h-3 text-muted-foreground" />
                          )}
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell"><Badge variant="outline">{wifi.sector}</Badge></TableCell>
                    <TableCell className="hidden md:table-cell">{wifi.branch?.name}</TableCell>
                    <TableCell className="hidden lg:table-cell">
                      {wifi.notes ? (
                        <div 
                          className="max-w-[150px] truncate cursor-pointer hover:text-primary transition-colors text-sm text-muted-foreground flex items-center gap-2"
                          onClick={(e) => { e.stopPropagation(); setNotesWifi(wifi); }}
                          title="Clique para ler as observações"
                        >
                          <FileText className="w-3 h-3" />
                          {wifi.notes}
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

          <DataTablePagination
            currentPage={currentPage}
            totalPages={totalPages}
            pageSize={pageSize}
            totalItems={totalItems}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
            itemLabel="redes Wi-Fi"
          />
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
                <Label htmlFor="ssid">SSID <span className="text-destructive ml-0.5">*</span></Label>
                <Input 
                  id="ssid" 
                  value={formData.ssid}
                  onChange={(e) => setFormData({...formData, ssid: e.target.value})}
                  required 
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="password">Senha {!editingWifi && <span className="text-destructive ml-0.5">*</span>}</Label>
                <Input 
                  id="password" 
                  value={formData.password}
                  onChange={(e) => setFormData({...formData, password: e.target.value})}
                  required={!editingWifi}
                  autoComplete="new-password"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="branch">Filial <span className="text-destructive ml-0.5">*</span></Label>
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
                <Label htmlFor="sector">Setor <span className="text-destructive ml-0.5">*</span></Label>
                <Input 
                  id="sector" 
                  value={formData.sector}
                  onChange={(e) => setFormData({...formData, sector: e.target.value})}
                  required 
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="notes">Observações</Label>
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
                Salvar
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

      {selectedWifi && (
        <DetailsModal
          isOpen={detailsModalOpen}
          onClose={() => setDetailsModalOpen(false)}
          title={`Wi-Fi: ${selectedWifi.ssid}`}
          description={selectedWifi.sector}
          details={[
            { label: "Matriz/Filial", value: selectedWifi.branch?.name || "Nenhuma" },
            { 
              label: "Senha", 
              value: (
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm">{showPasswords[selectedWifi.id] ? selectedWifi.password : '••••••••'}</span>
                  <Button variant="ghost" size="icon" className="h-6 w-6 ml-1 flex-shrink-0" onClick={() => togglePasswordVisibility(selectedWifi.id)} title="Mostrar/Ocultar Senha">
                    {showPasswords[selectedWifi.id] ? <EyeOff className="w-3 h-3 text-muted-foreground" /> : <Eye className="w-3 h-3 text-muted-foreground" />}
                  </Button>
                  <Button variant="ghost" size="icon" className="h-6 w-6 ml-1 flex-shrink-0" onClick={() => copyToClipboard(selectedWifi.password, selectedWifi.id)} title="Copiar Senha">
                    {copiedId === selectedWifi.id ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3 text-muted-foreground" />}
                  </Button>
                </div>
              )
            },
            { label: "Observações", value: selectedWifi.notes || "Nenhuma" }
          ]}
        />
      )}
    </div>
  );
}
