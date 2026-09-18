import React, { useState, useEffect } from 'react';
import { ScanLine, MoreHorizontal, Plus, Search, Edit, Trash, Copy, Check, Eye, EyeOff, Filter, Download } from 'lucide-react';
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { usePermissions } from "@/hooks/usePermissions";
import { DetailsModal } from "@/components/ui/details-modal";
import { useAuth } from "@/store/useAuth";
import { ExportReportModal, FilterOptions } from "@/components/reports/ExportReportModal";
import { exportCollectorsReport } from "@/services/reportService";
import { useQueryClient } from '@tanstack/react-query';

export function Collectors() {
  const queryClient = useQueryClient();
  const [collectors, setCollectors] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);
  const [collectorCategory, setCollectorCategory] = useState<string>("");
  const { canCreate, canEdit, canDelete } = usePermissions("collectors");

  // Filtros Avançados
  const [search, setSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState("ALL");
  const [defectiveFilter, setDefectiveFilter] = useState("ALL");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [returnWithDefect, setReturnWithDefect] = useState(false);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedCollector, setSelectedCollector] = useState<any>(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const { user } = useAuth();

  const [formData, setFormData] = useState({
    id: "",
    name: "",
    remoteUser: "",
    email: "",
    emailPassword: "",
    isDefective: false,
    branchId: ""
  });

  const [customModelMode, setCustomModelMode] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    fetchCollectors();
    fetchBranches();
    fetchInventory();
    fetchSettings();
  }, []);

  const fetchCollectors = async () => {
    try {
      const res = await api.get('/collectors');
      setCollectors(res.data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchBranches = async () => {
    try {
      const res = await api.get('/admin/branches');
      setBranches(res.data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchInventory = async () => {
    try {
      const res = await api.get('/inventory/items');
      setInventoryItems(res.data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchSettings = async () => {
    try {
      const res = await api.get('/settings?keys=INVENTORY_CATEGORY_COLLECTOR');
      res.data.forEach((s: any) => {
        if (s.key === 'INVENTORY_CATEGORY_COLLECTOR') setCollectorCategory(s.value);
      });
    } catch (e) {
      console.error(e);
    }
  };

  const availableInventoryModels = inventoryItems.filter(item => collectorCategory && item.categoryId === collectorCategory);

  const handleSave = async () => {
    if (!formData.name || !formData.branchId || !formData.remoteUser || !formData.email || !formData.emailPassword) {
      toast.error("Preencha todos os campos obrigatórios!");
      return;
    }
    
        try {
      if (formData.id) {
        await api.put(`/collectors/${formData.id}`, formData);
      } else {
        await api.post('/collectors', formData);
      }
      toast.success(formData.id ? "Coletor atualizado!" : "Coletor adicionado!");
      setIsModalOpen(false);
      fetchCollectors();
      fetchInventory();
      queryClient.invalidateQueries({ queryKey: ['inventoryItems'] });
    } catch (e) {
      toast.error("Erro na comunicação com o servidor.");
    }
  };

  const handleDelete = async () => {
    if (!itemToDelete) return;
    try {
      await api.delete(`/collectors/${itemToDelete}?returnWithDefect=${returnWithDefect}`);
      toast.success("Excluído com sucesso!");
      fetchCollectors();
      fetchInventory();
      queryClient.invalidateQueries({ queryKey: ['inventoryItems'] });
    } catch (e) {
      toast.error("Erro ao excluir coletor ou problema na comunicação.");
    } finally {
      setItemToDelete(null);
      setReturnWithDefect(false);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success("Senha copiada para a área de transferência!");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const openModal = (collector?: any) => {
    setShowPassword(false);
    if (collector) {
      const isKnownModel = availableInventoryModels.some(m => m.name === collector.name);
      setCustomModelMode(!isKnownModel && availableInventoryModels.length > 0);

      setFormData({
        ...collector,
        emailPassword: collector.emailPassword || "",
        remoteUser: collector.remoteUser || ""
      });
    } else {
      setCustomModelMode(false);
      setFormData({
        id: "",
        name: "",
        remoteUser: "",
        email: "",
        emailPassword: "",
        isDefective: false,
        branchId: ""
      });
    }
    setIsModalOpen(true);
  };

  const filtered = collectors.filter(c => {
    const searchLower = search.toLowerCase();
    const matchesSearch = 
      !search ||
      (c.name || "").toLowerCase().includes(searchLower) ||
      (c.remoteUser || "").toLowerCase().includes(searchLower) ||
      (c.email || "").toLowerCase().includes(searchLower);

    const matchesBranch = branchFilter === "ALL" || c.branchId === branchFilter;
    const matchesDefective = 
      defectiveFilter === "ALL" || 
      (defectiveFilter === "YES" ? c.isDefective : !c.isDefective);

    return matchesSearch && matchesBranch && matchesDefective;
  });

  const handleExportCollectors = async (format: "pdf" | "excel", filters: FilterOptions) => {
    let target = [...collectors];

    if (filters.search) {
      const term = filters.search.toLowerCase();
      target = target.filter(c =>
        (c.name || "").toLowerCase().includes(term) ||
        (c.remoteUser || "").toLowerCase().includes(term) ||
        (c.email || "").toLowerCase().includes(term)
      );
    }
    if (filters.branchId && filters.branchId !== "ALL") {
      target = target.filter(c => c.branchId === filters.branchId);
    }
    if (filters.status && filters.status !== "ALL") {
      if (filters.status === "NORMAL") target = target.filter(c => !c.isDefective);
      if (filters.status === "DEFECTIVE") target = target.filter(c => c.isDefective);
    }

    const summaryParts: string[] = [];
    if (filters.branchId && filters.branchId !== "ALL") {
      const br = branches.find(b => b.id === filters.branchId);
      summaryParts.push(`Filial: ${br?.name || "Específica"}`);
    } else {
      summaryParts.push("Filiais: Todas");
    }
    if (filters.status && filters.status !== "ALL") {
      summaryParts.push(`Situação: ${filters.status === "DEFECTIVE" ? "Com Avaria" : "Sem Avaria"}`);
    }
    if (filters.search) {
      summaryParts.push(`Termo: "${filters.search}"`);
    }

    await exportCollectorsReport({
      collectors: target,
      filtersSummary: summaryParts.join(" | "),
      currentUser: user,
      format,
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <ScanLine className="w-8 h-8 text-primary" />
            Controle de Coletores
          </h1>
          <p className="text-muted-foreground mt-1">
            Gerenciamento de coletores de dados alocados na operação.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row sm:flex-wrap w-full sm:w-auto items-stretch sm:items-center gap-2">
          <Button variant="outline" className="w-full sm:w-auto shrink-0" onClick={() => setIsExportModalOpen(true)}>
            <Download className="w-4 h-4 mr-2" />
            Exportar
          </Button>
          {canCreate && (
            <Button className="w-full sm:w-auto shrink-0" onClick={() => openModal()}>
              <Plus className="w-4 h-4 mr-2" />
              Novo Coletor
            </Button>
          )}
        </div>
      </div>

      {/* Barra de Filtros Avançados */}
      <div className="flex flex-col gap-3 bg-card shadow-sm p-3 rounded-lg border">
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Filtrar por coletor, email ou usuário remoto..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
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
                {branches.map(b => (
                  <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={defectiveFilter} onValueChange={setDefectiveFilter}>
              <SelectTrigger className="flex-1 min-w-[140px] h-9 text-xs bg-background">
                <SelectValue placeholder="Avaria" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Avaria: Todas</SelectItem>
                <SelectItem value="YES">Com Avaria</SelectItem>
                <SelectItem value="NO">Sem Avaria</SelectItem>
              </SelectContent>
            </Select>

            {(search || branchFilter !== "ALL" || defectiveFilter !== "ALL") && (
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => {
                  setSearch("");
                  setBranchFilter("ALL");
                  setDefectiveFilter("ALL");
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
                <TableHead>Coletor</TableHead>
                <TableHead className="hidden sm:table-cell">Filial</TableHead>
                <TableHead>Usuário Remoto</TableHead>
                <TableHead className="hidden lg:table-cell">Email</TableHead>
                <TableHead className="text-center hidden sm:table-cell">Avaria?</TableHead>
                {(canEdit || canDelete) && <TableHead className="text-right">Ações</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    Nenhum coletor encontrado com os filtros selecionados.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((collector) => (
                  <TableRow 
                    key={collector.id}
                    className="cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={(e) => {
                      const target = e.target as HTMLElement;
                      if (target.closest('button, a, input, [role="menuitem"], .no-row-click')) return;
                      setSelectedCollector(collector);
                      setDetailsModalOpen(true);
                    }}
                  >
                    <TableCell className="font-medium">{collector.name}</TableCell>
                    <TableCell className="hidden sm:table-cell">{collector.branch?.name || "-"}</TableCell>
                    <TableCell>{collector.remoteUser || "-"}</TableCell>
                    <TableCell className="hidden lg:table-cell" onClick={e => e.stopPropagation()}>
                      {collector.email ? (
                        <div className="flex items-center gap-2">
                          <span>{collector.email}</span>
                          {collector.emailPassword && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 text-muted-foreground hover:text-foreground"
                              onClick={(e) => { e.stopPropagation(); copyToClipboard(collector.emailPassword, collector.id); }}
                              title="Copiar Senha do Email"
                            >
                              {copiedId === collector.id ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
                            </Button>
                          )}
                        </div>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell className="text-center hidden sm:table-cell">
                      {collector.isDefective ? (
                        <span className="text-destructive font-bold text-sm">SIM</span>
                      ) : (
                        <span className="text-green-600 font-medium text-sm">NÃO</span>
                      )}
                    </TableCell>
                    {(canEdit || canDelete) && (
                      <TableCell className="text-right no-row-click" onClick={e => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {canEdit && (
                              <DropdownMenuItem onClick={() => openModal(collector)} className="cursor-pointer">
                                <Edit className="w-4 h-4 mr-2" /> Editar
                              </DropdownMenuItem>
                            )}
                            {canDelete && (
                              <DropdownMenuItem 
                                onClick={() => {
                                  setItemToDelete(collector.id);
                                  setReturnWithDefect(collector.isDefective || false);
                                }} 
                                className="cursor-pointer text-destructive focus:bg-destructive/10"
                              >
                                <Trash className="w-4 h-4 mr-2" /> Excluir
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Modal de Cadastro / Edição */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{formData.id ? "Editar Coletor" : "Novo Coletor"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            
            <div className="grid gap-2">
              <div className="flex justify-between items-center">
                <Label>Coletor</Label>
                {availableInventoryModels.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomModelMode(!customModelMode);
                      setFormData({ ...formData, name: "" });
                    }}
                    className="text-xs text-primary hover:underline"
                  >
                    {customModelMode ? "Selecionar do Inventário" : "Digitar modelo manual"}
                  </button>
                )}
              </div>

              {availableInventoryModels.length > 0 && !customModelMode ? (
                <Select value={formData.name} onValueChange={v => setFormData({...formData, name: v})}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o coletor do inventário..." />
                  </SelectTrigger>
                  <SelectContent>
                    {availableInventoryModels.map(item => (
                      <SelectItem key={item.id} value={item.name}>
                        {item.name} (Disp: {item.qtyAvailable})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input 
                  value={formData.name} 
                  onChange={e => setFormData({...formData, name: e.target.value})} 
                  placeholder={availableInventoryModels.length === 0 ? "Nenhum coletor no inventário. Digite ex: Zebra TC21" : "Digite a marca/modelo..."} 
                />
              )}
            </div>
            
            <div className="grid gap-2">
              <Label>Filial</Label>
              <Select value={formData.branchId} onValueChange={v => setFormData({...formData, branchId: v})}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  {branches.map(b => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>Usuário Remoto</Label>
              <Input value={formData.remoteUser} onChange={e => setFormData({...formData, remoteUser: e.target.value})} placeholder="Ex: 99 - Separação" />
            </div>

            <div className="grid gap-2">
              <Label>Email</Label>
              <Input type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} placeholder="Ex: coletor01@empresa.com.br" />
            </div>

            <div className="grid gap-2">
              <Label>Senha do Email</Label>
              <div className="relative">
                <Input 
                  type={showPassword ? "text" : "password"} 
                  value={formData.emailPassword} 
                  onChange={e => setFormData({...formData, emailPassword: e.target.value})} 
                  placeholder="Senha da conta"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center space-x-2 mt-2">
              <Checkbox 
                id="defective" 
                checked={formData.isDefective}
                onCheckedChange={(c) => setFormData({...formData, isDefective: c === true})}
              />
              <Label htmlFor="defective" className="text-destructive font-medium cursor-pointer">
                Este coletor apresenta avaria / está em manutenção
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Confirmação de Exclusão */}
      <ConfirmDialog
        open={!!itemToDelete}
        onOpenChange={(open) => {
          if (!open) {
            setItemToDelete(null);
            setReturnWithDefect(false);
          }
        }}
        title="Excluir Coletor"
        description="Tem certeza que deseja excluir este coletor do controle? O aparelho será desvinculado e o estoque do inventário será atualizado automaticamente."
        onConfirm={handleDelete}
      >
        <div 
          className="flex items-center space-x-2 pt-2 cursor-pointer select-none" 
          onClick={() => setReturnWithDefect(!returnWithDefect)}
        >
          <Checkbox
            id="returnWithDefectCollector"
            checked={returnWithDefect}
            onCheckedChange={(checked) => setReturnWithDefect(!!checked)}
          />
          <Label htmlFor="returnWithDefectCollector" className="text-sm font-medium cursor-pointer text-foreground">
            Retornar ao inventário como <span className="font-semibold text-amber-600">Disp. c/ Avaria</span>
          </Label>
        </div>
      </ConfirmDialog>

      {selectedCollector && (
        <DetailsModal
          isOpen={detailsModalOpen}
          onClose={() => setDetailsModalOpen(false)}
          title={selectedCollector.name}
          description="Coletor"
          details={[
            { label: "Usuário Remoto", value: selectedCollector.remoteUser || "Nenhum" },
            { label: "Filial", value: selectedCollector.branch?.name || "Nenhuma" },
            { 
              label: "Email", 
              value: selectedCollector.email ? (
                <div className="flex flex-col gap-1">
                  <span>{selectedCollector.email}</span>
                  {selectedCollector.emailPassword && (
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">Senha: {showPassword ? selectedCollector.emailPassword : '••••••••'}</span>
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setShowPassword(!showPassword)}>
                        {showPassword ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      </Button>
                      <Button variant="ghost" size="icon" className="h-6 w-6 ml-1 flex-shrink-0" onClick={() => copyToClipboard(selectedCollector.emailPassword, selectedCollector.id)} title="Copiar Senha do Email">
                        {copiedId === selectedCollector.id ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3 text-muted-foreground" />}
                      </Button>
                    </div>
                  )}
                </div>
              ) : "Nenhum"
            },
            { label: "Avaria?", value: selectedCollector.isDefective ? <span className="text-destructive font-bold text-sm">SIM</span> : <span className="text-green-600 font-medium text-sm">NÃO</span> }
          ]}
        />
      )}

      <ExportReportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        module="collectors"
        title="Exportar Relatório de Coletores"
        branches={branches}
        initialFilters={{
          branchId: branchFilter,
          status: defectiveFilter === "YES" ? "DEFECTIVE" : defectiveFilter === "NO" ? "NORMAL" : "ALL",
          search: search,
        }}
        filteredCount={filtered.length}
        onExport={handleExportCollectors}
      />
    </div>
  );
}
