import React, { useState, useEffect } from 'react';
import { Laptop, Monitor, MoreHorizontal, Plus, Search, Edit, Trash, FileText, Filter, Download } from 'lucide-react';
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { usePermissions } from "@/hooks/usePermissions";
import { DetailsModal } from "@/components/ui/details-modal";
import { useAuth } from "@/store/useAuth";
import { ExportReportModal, FilterOptions } from "@/components/reports/ExportReportModal";
import { exportNotebooksReport } from "@/services/reportService";
import { useQueryClient } from '@tanstack/react-query';

export function Notebooks() {
  const queryClient = useQueryClient();
  const [notebooks, setNotebooks] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);
  const [notebookCategory, setNotebookCategory] = useState<string>("");
  const [pcCategory, setPcCategory] = useState<string>("");
  const { canCreate, canEdit, canDelete } = usePermissions("notebooks");

  // Filtros Avançados
  const [search, setSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState("ALL");
  const [defectiveFilter, setDefectiveFilter] = useState("ALL");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [returnWithDefect, setReturnWithDefect] = useState(false);
  const [viewNotes, setViewNotes] = useState<{ name: string; notes: string } | null>(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedNotebook, setSelectedNotebook] = useState<any>(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const { user } = useAuth();

  const [formData, setFormData] = useState({
    id: "",
    name: "",
    type: "NOTEBOOK" as "NOTEBOOK" | "PC",
    userName: "",
    notes: "",
    isDefective: false,
    branchId: ""
  });

  const [customModelMode, setCustomModelMode] = useState(false);

  useEffect(() => {
    fetchNotebooks();
    fetchBranches();
    fetchInventory();
    fetchSettings();
  }, []);

  const fetchNotebooks = async () => {
    try {
      const res = await api.get('/notebooks');
      setNotebooks(res.data);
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
      const res = await api.get('/settings?keys=INVENTORY_CATEGORY_NOTEBOOK,INVENTORY_CATEGORY_PC');
      res.data.forEach((s: any) => {
        if (s.key === 'INVENTORY_CATEGORY_NOTEBOOK') setNotebookCategory(s.value);
        if (s.key === 'INVENTORY_CATEGORY_PC') setPcCategory(s.value);
      });
    } catch (e) {
      console.error(e);
    }
  };

  const availableInventoryModels = inventoryItems.filter(item => {
    if (formData.type === 'PC') return pcCategory && item.categoryId === pcCategory;
    return notebookCategory && item.categoryId === notebookCategory;
  });

  const handleSave = async () => {
    if (!formData.name || !formData.userName || !formData.branchId) {
      toast.error("Preencha o modelo, usuário e a filial!");
      return;
    }
    
        try {
      if (formData.id) {
        await api.put(`/notebooks/${formData.id}`, formData);
      } else {
        await api.post('/notebooks', formData);
      }
      toast.success(formData.id ? "Notebook atualizado!" : "Notebook adicionado!");
      setIsModalOpen(false);
      fetchNotebooks();
      fetchInventory();
      queryClient.invalidateQueries({ queryKey: ['inventoryItems'] });
    } catch (e) {
      toast.error("Erro na comunicação com o servidor.");
    }
  };

  const handleDelete = async () => {
    if (!itemToDelete) return;
    try {
      await api.delete(`/notebooks/${itemToDelete}?returnWithDefect=${returnWithDefect}`);
      toast.success("Excluído com sucesso!");
      fetchNotebooks();
      fetchInventory();
      queryClient.invalidateQueries({ queryKey: ['inventoryItems'] });
    } catch (e) {
      toast.error("Erro ao excluir notebook ou problema na comunicação.");
    } finally {
      setItemToDelete(null);
      setReturnWithDefect(false);
    }
  };

  const openModal = (notebook?: any) => {
    if (notebook) {
      const isKnownModel = availableInventoryModels.some(m => m.name === notebook.name);
      setCustomModelMode(!isKnownModel && availableInventoryModels.length > 0);

      setFormData({
        id: notebook.id,
        name: notebook.name,
        type: notebook.type || "NOTEBOOK",
        userName: notebook.userName,
        notes: notebook.notes || "",
        isDefective: notebook.isDefective,
        branchId: notebook.branchId
      });
    } else {
      setCustomModelMode(false);
      setFormData({
        id: "",
        name: "",
        type: "NOTEBOOK",
        userName: "",
        notes: "",
        isDefective: false,
        branchId: ""
      });
    }
    setIsModalOpen(true);
  };

  const filtered = notebooks.filter(n => {
    const searchLower = search.toLowerCase();
    const matchesSearch = 
      !search ||
      (n.name || "").toLowerCase().includes(searchLower) ||
      (n.userName || "").toLowerCase().includes(searchLower) ||
      (n.notes || "").toLowerCase().includes(searchLower);

    const matchesBranch = branchFilter === "ALL" || n.branchId === branchFilter;
    const matchesDefective = 
      defectiveFilter === "ALL" || 
      (defectiveFilter === "YES" ? n.isDefective : !n.isDefective);

    return matchesSearch && matchesBranch && matchesDefective;
  });

  const handleExportNotebooks = async (format: "pdf" | "excel", filters: FilterOptions) => {
    let target = [...notebooks];

    if (filters.search) {
      const term = filters.search.toLowerCase();
      target = target.filter(n =>
        (n.name || "").toLowerCase().includes(term) ||
        (n.userName || "").toLowerCase().includes(term) ||
        (n.notes || "").toLowerCase().includes(term)
      );
    }
    if (filters.branchId && filters.branchId !== "ALL") {
      target = target.filter(n => n.branchId === filters.branchId);
    }
    if (filters.typeOrCategory && filters.typeOrCategory !== "ALL") {
      target = target.filter(n => n.type === filters.typeOrCategory);
    }
    if (filters.status && filters.status !== "ALL") {
      if (filters.status === "NORMAL") target = target.filter(n => !n.isDefective);
      if (filters.status === "DEFECTIVE") target = target.filter(n => n.isDefective);
    }

    const summaryParts: string[] = [];
    if (filters.typeOrCategory && filters.typeOrCategory !== "ALL") {
      summaryParts.push(`Tipo: ${filters.typeOrCategory === "PC" ? "Computadores (PC)" : "Notebooks"}`);
    } else {
      summaryParts.push("Tipos: Notebooks & PCs");
    }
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

    await exportNotebooksReport({
      notebooks: target,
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
            <Laptop className="w-8 h-8 text-primary" />
            Controle de Computadores
          </h1>
          <p className="text-muted-foreground mt-1">
            Gerenciamento de notebooks e PCs corporativos alocados com colaboradores.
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
              Novo Computador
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
              placeholder="Filtrar por usuário, modelo ou observação..."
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
                <TableHead>Tipo</TableHead>
                <TableHead>Modelo</TableHead>
                <TableHead className="hidden sm:table-cell">Filial</TableHead>
                <TableHead>Usuário</TableHead>
                <TableHead className="hidden lg:table-cell">Observações</TableHead>
                <TableHead className="text-center hidden md:table-cell">Avaria?</TableHead>
                {(canEdit || canDelete) && <TableHead className="text-right">Ações</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    Nenhum notebook encontrado com os filtros selecionados.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((nb) => (
                  <TableRow 
                    key={nb.id}
                    className="cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={(e) => {
                      const target = e.target as HTMLElement;
                      if (target.closest('button, a, input, [role="menuitem"], .no-row-click')) return;
                      setSelectedNotebook(nb);
                      setDetailsModalOpen(true);
                    }}
                  >
                    <TableCell>
                      <div className="flex items-center gap-2 text-muted-foreground" title={nb.type === 'PC' ? 'Computador Desktop' : 'Notebook'}>
                        {nb.type === 'PC' ? <Monitor className="w-4 h-4" /> : <Laptop className="w-4 h-4" />}
                      </div>
                    </TableCell>
                    <TableCell className="font-medium">{nb.name}</TableCell>
                    <TableCell className="hidden sm:table-cell">{nb.branch?.name || "-"}</TableCell>
                    <TableCell>{nb.userName}</TableCell>
                    <TableCell className="hidden lg:table-cell">
                      {nb.notes ? (
                        <div 
                          className="max-w-[220px] truncate text-muted-foreground cursor-pointer hover:text-foreground flex items-center gap-1.5" 
                          title="Clique para ler as observações completas"
                          onClick={(e) => { e.stopPropagation(); setViewNotes({ name: `${nb.name} - ${nb.userName}`, notes: nb.notes }); }}
                        >
                          <FileText className="w-3.5 h-3.5 shrink-0 text-primary" />
                          <span className="truncate">{nb.notes}</span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-center hidden md:table-cell">
                      {nb.isDefective ? (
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
                              <DropdownMenuItem onClick={() => openModal(nb)} className="cursor-pointer">
                                <Edit className="w-4 h-4 mr-2" /> Editar
                              </DropdownMenuItem>
                            )}
                            {canDelete && (
                              <DropdownMenuItem 
                                onClick={() => {
                                  setItemToDelete(nb.id);
                                  setReturnWithDefect(nb.isDefective || false);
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
            <DialogTitle>{formData.id ? "Editar Computador" : "Novo Computador"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            
            {!formData.id && (
              <div className="grid gap-2">
                <Label>Tipo de Dispositivo</Label>
                <RadioGroup 
                  value={formData.type} 
                  onValueChange={(v) => {
                    setFormData({...formData, type: v as any, name: ""});
                    setCustomModelMode(false);
                  }}
                  className="flex space-x-4"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="NOTEBOOK" id="t-notebook" />
                    <Label htmlFor="t-notebook" className="cursor-pointer">Notebook</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="PC" id="t-pc" />
                    <Label htmlFor="t-pc" className="cursor-pointer">Computador Desktop (PC)</Label>
                  </div>
                </RadioGroup>
              </div>
            )}
            
            <div className="grid gap-2">
              <div className="flex justify-between items-center">
                <Label>Modelo</Label>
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
                    <SelectValue placeholder="Selecione o modelo do inventário..." />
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
                  placeholder={availableInventoryModels.length === 0 ? "Nenhum equipamento no inventário." : "Digite o modelo..."} 
                />
              )}
            </div>

            <div className="grid gap-2">
              <Label>Usuário</Label>
              <Input value={formData.userName} onChange={e => setFormData({...formData, userName: e.target.value})} placeholder="Nome do colaborador" />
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
              <Label>Observações (Opcional)</Label>
              <Textarea 
                value={formData.notes} 
                onChange={e => setFormData({...formData, notes: e.target.value})} 
                placeholder="Detalhes adicionais, patrimônio, periféricos..."
                className="min-h-[80px] resize-y"
              />
            </div>

            <div className="flex items-center space-x-2 mt-2">
              <Checkbox 
                id="defective" 
                checked={formData.isDefective}
                onCheckedChange={(c) => setFormData({...formData, isDefective: c === true})}
              />
              <Label htmlFor="defective" className="text-destructive font-medium cursor-pointer">
                Este equipamento apresenta avaria / está em manutenção
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Observações */}
      <Dialog open={!!viewNotes} onOpenChange={(open) => !open && setViewNotes(null)}>
        <DialogContent className="sm:max-w-[450px]">
          <DialogHeader>
            <DialogTitle>Observações - {viewNotes?.name}</DialogTitle>
          </DialogHeader>
          <div className="py-4 text-sm whitespace-pre-wrap max-h-[60vh] overflow-y-auto leading-relaxed">
            {viewNotes?.notes}
          </div>
          <DialogFooter>
            <Button onClick={() => setViewNotes(null)}>Fechar</Button>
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
        title="Excluir Notebook"
        description="Tem certeza que deseja excluir este notebook do controle? O aparelho será desvinculado e o estoque do inventário será atualizado automaticamente."
        onConfirm={handleDelete}
      >
        <div 
          className="flex items-center space-x-2 pt-2 cursor-pointer select-none" 
          onClick={() => setReturnWithDefect(!returnWithDefect)}
        >
          <Checkbox
            id="returnWithDefectNotebook"
            checked={returnWithDefect}
            onCheckedChange={(checked) => setReturnWithDefect(!!checked)}
          />
          <Label htmlFor="returnWithDefectNotebook" className="text-sm font-medium cursor-pointer text-foreground">
            Retornar ao inventário como <span className="font-semibold text-amber-600">Disp. c/ Avaria</span>
          </Label>
        </div>
      </ConfirmDialog>

      {selectedNotebook && (
        <DetailsModal
          isOpen={detailsModalOpen}
          onClose={() => setDetailsModalOpen(false)}
          title={selectedNotebook.name}
          description={selectedNotebook.type === 'PC' ? 'Computador' : 'Notebook'}
          details={[
            { label: "Usuário", value: selectedNotebook.userName },
            { label: "Filial", value: selectedNotebook.branch?.name || "Nenhuma" },
            { label: "Observações", value: selectedNotebook.notes || "Nenhuma" },
            { label: "Avaria?", value: selectedNotebook.isDefective ? <span className="text-destructive font-bold text-sm">SIM</span> : <span className="text-green-600 font-medium text-sm">NÃO</span> }
          ]}
        />
      )}

      <ExportReportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        module="notebooks"
        title="Exportar Relatório de Computadores & Notebooks"
        branches={branches}
        initialFilters={{
          branchId: branchFilter,
          status: defectiveFilter === "YES" ? "DEFECTIVE" : defectiveFilter === "NO" ? "NORMAL" : "ALL",
          search: search,
        }}
        filteredCount={filtered.length}
        onExport={handleExportNotebooks}
      />
    </div>
  );
}
