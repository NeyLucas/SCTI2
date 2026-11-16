import React, { useState } from "react";
import { Plus, Search, MoreHorizontal, Edit, Trash, Network as NetworkIcon, Copy, Check, Filter } from "lucide-react";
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
import { DetailsModal } from "@/components/ui/details-modal";
import { isValidIp, isValidMac } from "@/lib/masks";
import { copyToClipboard as copyToClipboardUtil } from "@/lib/clipboard";
import { DataTablePagination, usePagination } from "@/components/common/DataTablePagination";

export function IPs() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [branchFilter, setBranchFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingIp, setEditingIp] = useState<any>(null);
  const [customTypeMode, setCustomTypeMode] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [ipToDelete, setIpToDelete] = useState<string | null>(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedIp, setSelectedIp] = useState<any>(null);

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
    if (!isValidIp(formData.ip)) {
      toast.error("Endereço IP inválido! Ex: 192.168.1.100");
      return;
    }
    if (formData.macAddress && !isValidMac(formData.macAddress)) {
      toast.error("Endereço MAC inválido! Ex: 00:1A:2B:3C:4D:5E");
      return;
    }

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

  const copyToClipboard = async (text: string, id: string) => {
    const ok = await copyToClipboardUtil(text);
    if (ok) {
      setCopiedId(id);
      toast.success("Copiado com sucesso!");
      setTimeout(() => {
        setCopiedId(null);
      }, 2000);
    } else {
      toast.error("Erro ao copiar para a área de transferência.");
    }
  };

  const filteredIps = ips.filter((i: any) => {
    const matchesSearch = 
      i.ip.toLowerCase().includes(searchTerm.toLowerCase()) ||
      i.device.toLowerCase().includes(searchTerm.toLowerCase()) ||
      i.branch.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      i.type.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesBranch = branchFilter === "ALL" || i.branchId === branchFilter;
    const matchesType = typeFilter === "ALL" || i.typeId === typeFilter;
    return matchesSearch && matchesBranch && matchesType;
  });

  const {
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedIps,
  } = usePagination(filteredIps, 10);

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Controle de IPs</h1>
        </div>
        <Button onClick={openNewModal} className="w-full sm:w-auto shrink-0">
          <Plus className="w-4 h-4 mr-2" />
          Novo IP
        </Button>
      </div>

      {/* Barra de Filtros Avançados */}
      <div className="flex flex-col gap-3 bg-card p-3 rounded-lg border">
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar IP, dispositivo, filial..."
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
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="flex-1 min-w-[150px] h-9 text-xs bg-background">
                <SelectValue placeholder="Tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todos os Tipos</SelectItem>
                {ipTypes.map((t: any) => (
                  <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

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

            {(searchTerm || branchFilter !== "ALL" || typeFilter !== "ALL") && (
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => {
                  setSearchTerm("");
                  setBranchFilter("ALL");
                  setTypeFilter("ALL");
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
                <TableHead>Endereço IP</TableHead>
                <TableHead>Dispositivo</TableHead>
                <TableHead className="hidden md:table-cell">MAC Address</TableHead>
                <TableHead className="hidden sm:table-cell">Tipo</TableHead>
                <TableHead className="hidden lg:table-cell">Matriz / Filial</TableHead>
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
                paginatedIps.map((ipEntry: any) => (
                  <TableRow 
                    key={ipEntry.id}
                    className="cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={(e) => {
                      const target = e.target as HTMLElement;
                      if (target.closest('button, a, input, [role="menuitem"], .no-row-click')) return;
                      setSelectedIp(ipEntry);
                      setDetailsModalOpen(true);
                    }}
                  >
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <NetworkIcon className="w-4 h-4 text-primary" />
                        <span className="font-mono">{ipEntry.ip}</span>
                        <Button variant="ghost" size="icon" className="h-6 w-6 ml-1" onClick={(e) => { e.stopPropagation(); copyToClipboard(ipEntry.ip, ipEntry.id); }} title="Copiar IP">
                          {copiedId === ipEntry.id ? (
                            <Check className="w-3 h-3 text-green-500" />
                          ) : (
                            <Copy className="w-3 h-3 text-muted-foreground" />
                          )}
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell>{ipEntry.device}</TableCell>
                    <TableCell className="font-mono text-sm text-muted-foreground hidden md:table-cell">
                      {ipEntry.macAddress ? (
                        <div className="flex items-center gap-2">
                          {ipEntry.macAddress}
                          <Button variant="ghost" size="icon" className="h-6 w-6 ml-1 flex-shrink-0" onClick={(e) => { e.stopPropagation(); copyToClipboard(ipEntry.macAddress, `mac-${ipEntry.id}`); }} title="Copiar MAC">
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
                    <TableCell className="hidden sm:table-cell"><Badge variant="outline">{ipEntry.type?.name}</Badge></TableCell>
                    <TableCell className="hidden lg:table-cell">{ipEntry.branch?.name}</TableCell>
                    <TableCell className="text-right no-row-click" onClick={e => e.stopPropagation()}>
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

          <DataTablePagination
            currentPage={currentPage}
            totalPages={totalPages}
            pageSize={pageSize}
            totalItems={totalItems}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
            itemLabel="IPs"
          />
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
                <Label htmlFor="ip">Endereço IP <span className="text-destructive ml-0.5">*</span></Label>
                <Input 
                  id="ip" 
                  mask="ip"
                  value={formData.ip}
                  onChange={(e) => setFormData({...formData, ip: e.target.value})}
                  placeholder="ex: 192.168.1.100"
                  required 
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="device">Dispositivo <span className="text-destructive ml-0.5">*</span></Label>
                <Input 
                  id="device" 
                  value={formData.device}
                  onChange={(e) => setFormData({...formData, device: e.target.value})}
                  required 
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="macAddress">MAC Address</Label>
                <Input 
                  id="macAddress" 
                  mask="mac"
                  value={formData.macAddress}
                  onChange={(e) => setFormData({...formData, macAddress: e.target.value})}
                  placeholder="ex: 00:1A:2B:3C:4D:5E"
                />
              </div>
              <div className="grid gap-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="type">Tipo <span className="text-destructive ml-0.5">*</span></Label>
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

      {selectedIp && (
        <DetailsModal
          isOpen={detailsModalOpen}
          onClose={() => setDetailsModalOpen(false)}
          title={`IP: ${selectedIp.ip}`}
          description={selectedIp.device}
          details={[
            { label: "Matriz/Filial", value: selectedIp.branch?.name || "Nenhuma" },
            { label: "Tipo", value: selectedIp.type?.name || "Nenhum" },
            { 
              label: "MAC Address", 
              value: selectedIp.macAddress ? (
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm">{selectedIp.macAddress}</span>
                  <Button variant="ghost" size="icon" className="h-6 w-6 ml-1 flex-shrink-0" onClick={() => copyToClipboard(selectedIp.macAddress, `mac-${selectedIp.id}`)} title="Copiar MAC">
                    {copiedId === `mac-${selectedIp.id}` ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3 text-muted-foreground" />}
                  </Button>
                </div>
              ) : "Nenhum" 
            },
          ]}
        />
      )}
    </div>
  );
}
