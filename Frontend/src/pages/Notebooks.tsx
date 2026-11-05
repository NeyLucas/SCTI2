import React, { useState, useEffect } from 'react';
import { Laptop, Monitor, MoreHorizontal, Plus, Search, Edit, Trash, FileText, Filter, Download, Check } from 'lucide-react';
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
import { exportNotebooksReport, generateResponsibilityTermPdf } from "@/services/reportService";
import { useQueryClient } from '@tanstack/react-query';
import { cn } from "@/lib/utils";
import { isValidCpf, isValidEmail, isValidPhone } from "@/lib/masks";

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
  const [returnCondition, setReturnCondition] = useState("");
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

  const [termFields, setTermFields] = useState({
    generateTerm: false,
    cpf: "",
    role: "",
    sector: "",
    email: "",
    phone: "",
    serialOrImei: "",
    deviceValue: "",
    deliveryCondition: "Bom estado",
    expectedReturnDate: "",
    accessories: [] as string[],
    notes: ""
  });
  const [customAccessory, setCustomAccessory] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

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

    if (termFields.generateTerm) {
      if (!termFields.cpf.trim() || !isValidCpf(termFields.cpf)) {
        toast.error("CPF do colaborador inválido!");
        return;
      }
      if (!termFields.email.trim() || !isValidEmail(termFields.email)) {
        toast.error("E-mail do colaborador inválido!");
        return;
      }
      if (!termFields.phone.trim() || !isValidPhone(termFields.phone)) {
        toast.error("Telefone/Contato do colaborador inválido!");
        return;
      }
      if (!termFields.serialOrImei.trim()) {
        toast.error("O Nº de Série / Service Tag é obrigatório para gerar o termo!");
        return;
      }
    }

    if (isSubmitting) return;
    setIsSubmitting(true);

    const payload: any = {
      ...formData,
      termData: termFields.generateTerm ? {
        ...termFields,
        email: termFields.email.trim(),
        phone: termFields.phone.trim(),
        recipientName: formData.userName
      } : undefined
    };
    
    try {
      let res;
      if (formData.id) {
        res = await api.put(`/notebooks/${formData.id}`, payload);
      } else {
        res = await api.post('/notebooks', payload);
      }
      toast.success(formData.id ? "Computador atualizado!" : "Computador adicionado!");

      if (termFields.generateTerm && res.data?.activeTerm) {
        try {
          await generateResponsibilityTermPdf(res.data.activeTerm);
          toast.success("Termo de Responsabilidade baixado com sucesso!");
        } catch (pdfErr) {
          console.error("Erro ao gerar PDF do termo:", pdfErr);
        }
      }

      setIsModalOpen(false);
      fetchNotebooks();
      fetchInventory();
      queryClient.invalidateQueries({ queryKey: ['inventoryItems'] });
    } catch (e: any) {
      toast.error(e.response?.data?.error || "Erro na comunicação com o servidor.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!itemToDelete) return;
    try {
      const query = new URLSearchParams();
      query.append("returnWithDefect", String(returnWithDefect));
      if (returnCondition.trim()) {
        query.append("returnCondition", returnCondition.trim());
      }
      await api.delete(`/notebooks/${itemToDelete}?${query.toString()}`);
      toast.success("Excluído com sucesso!");
      fetchNotebooks();
      fetchInventory();
      queryClient.invalidateQueries({ queryKey: ['inventoryItems'] });
    } catch (e) {
      toast.error("Erro ao excluir notebook ou problema na comunicação.");
    } finally {
      setItemToDelete(null);
      setReturnWithDefect(false);
      setReturnCondition("");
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
        branchId: notebook.branchId || ""
      });
      setTermFields({
        generateTerm: false,
        cpf: notebook.activeTerm?.recipientCpf || "",
        role: notebook.activeTerm?.recipientRole || "",
        sector: notebook.activeTerm?.recipientSector || "",
        email: notebook.activeTerm?.recipientEmail || "",
        phone: notebook.activeTerm?.recipientPhone || "",
        serialOrImei: notebook.activeTerm?.serialOrImei || "",
        deviceValue: notebook.activeTerm?.deviceValue ? String(notebook.activeTerm.deviceValue) : "",
        deliveryCondition: notebook.activeTerm?.deliveryCondition || "Bom estado",
        expectedReturnDate: notebook.activeTerm?.expectedReturnDate ? notebook.activeTerm.expectedReturnDate.split('T')[0] : "",
        accessories: notebook.activeTerm?.accessories || [],
        notes: notebook.activeTerm?.notes || ""
      });
      setCustomAccessory("");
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
      setTermFields({
        generateTerm: false,
        cpf: "",
        role: "",
        sector: "",
        email: "",
        phone: "",
        serialOrImei: "",
        deviceValue: "",
        deliveryCondition: "Bom estado",
        expectedReturnDate: "",
        accessories: [],
        notes: ""
      });
      setCustomAccessory("");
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
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
            <Laptop className="w-8 h-8 text-primary" />
            Controle de Computadores
          </h1>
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
      <div className="flex flex-col gap-3 bg-card p-3 rounded-lg border">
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
                <TableHead className="text-center">Termo</TableHead>
                {(canEdit || canDelete) && <TableHead className="text-right">Ações</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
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
                    <TableCell className="text-center no-row-click" onClick={e => e.stopPropagation()}>
                      {nb.activeTerm ? (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 px-2 text-xs border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-900 dark:text-blue-300 flex items-center gap-1 mx-auto"
                          title={`Baixar Termo (${nb.activeTerm.authCode})`}
                          onClick={() => generateResponsibilityTermPdf(nb.activeTerm)}
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span className="hidden lg:inline">PDF</span>
                        </Button>
                      ) : (
                        <span className="text-muted-foreground text-xs">-</span>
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
                                  setReturnCondition("");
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
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{formData.id ? "Editar Computador" : "Novo Computador"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            
            {!formData.id && (
              <div className="grid gap-2">
                <Label>Tipo <span className="text-destructive ml-0.5">*</span></Label>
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
                    <Label htmlFor="t-pc" className="cursor-pointer">Desktop</Label>
                  </div>
                </RadioGroup>
              </div>
            )}
            
            <div className="grid gap-2">
              <div className="flex justify-between items-center">
                <Label>Modelo <span className="text-destructive ml-0.5">*</span></Label>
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
                        {item.name} — {item.qtyAvailable} disp.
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
              <Label>Usuário <span className="text-destructive ml-0.5">*</span></Label>
              <Input value={formData.userName} onChange={e => setFormData({...formData, userName: e.target.value})} placeholder="Nome do colaborador" />
            </div>

            <div className="grid gap-2">
              <Label>Filial {termFields.generateTerm && <span className="text-destructive ml-0.5">*</span>}</Label>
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
              <Label>Observações</Label>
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

            {/* Seção do Termo de Responsabilidade */}
            <div className="pt-3 border-t space-y-3">
              {formData.id && notebooks.find(n => n.id === formData.id)?.activeTerm ? (
                <div className="p-3 bg-blue-50/70 dark:bg-blue-950/30 rounded-xl border border-blue-200 dark:border-blue-800 flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="text-xs font-semibold text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5" />
                      Termo de Responsabilidade Ativo
                    </span>
                    <p className="text-[11px] text-muted-foreground font-mono">
                      Cód: {notebooks.find(n => n.id === formData.id)?.activeTerm?.authCode}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs border-blue-300 text-blue-700 hover:bg-blue-100 dark:border-blue-700 dark:text-blue-300 flex items-center gap-1"
                    onClick={() => {
                      const activeTerm = notebooks.find(n => n.id === formData.id)?.activeTerm;
                      if (activeTerm) generateResponsibilityTermPdf(activeTerm);
                    }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    Baixar PDF
                  </Button>
                </div>
              ) : (
                <>
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="notebookGenerateTerm" 
                      checked={termFields.generateTerm} 
                      onCheckedChange={(c) => setTermFields(prev => ({ ...prev, generateTerm: c as boolean }))} 
                    />
                    <Label htmlFor="notebookGenerateTerm" className="text-xs font-semibold cursor-pointer text-primary flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5" />
                      Gerar Termo de Responsabilidade e Posse
                    </Label>
                  </div>

                  {termFields.generateTerm && (
                    <div className="p-3 bg-primary/5 rounded-lg border border-primary/20 space-y-3 animate-in fade-in slide-in-from-top-1 duration-200 [&_input]:bg-background [&_button[role=combobox]]:bg-background">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <Label className="text-[11px] font-semibold">CPF do Colaborador <span className="text-destructive ml-0.5">*</span></Label>
                          <Input
                            placeholder="000.000.000-00"
                            mask="cpf"
                            value={termFields.cpf}
                            onChange={(e) => setTermFields(prev => ({ ...prev, cpf: e.target.value }))}
                            className="h-8 text-xs"
                            required
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[11px] font-semibold">Cargo / Função</Label>
                          <Input
                            placeholder="Ex: Desenvolvedor, Analista..."
                            value={termFields.role}
                            onChange={(e) => setTermFields(prev => ({ ...prev, role: e.target.value }))}
                            className="h-8 text-xs"
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[11px] font-semibold">Setor / Departamento</Label>
                          <Input
                            placeholder="Ex: TI, Financeiro, RH..."
                            value={termFields.sector}
                            onChange={(e) => setTermFields(prev => ({ ...prev, sector: e.target.value }))}
                            className="h-8 text-xs"
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[11px] font-semibold">Nº de Série / Service Tag <span className="text-destructive ml-0.5">*</span></Label>
                          <Input
                            placeholder="Identificador do computador..."
                            value={termFields.serialOrImei}
                            onChange={(e) => setTermFields(prev => ({ ...prev, serialOrImei: e.target.value }))}
                            className="h-8 text-xs"
                            required
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[11px] font-semibold">E-mail do Colaborador</Label>
                          <Input
                            type="email"
                            placeholder="colaborador@empresa.com.br"
                            value={termFields.email}
                            onChange={(e) => setTermFields(prev => ({ ...prev, email: e.target.value }))}
                            className="h-8 text-xs"
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[11px] font-semibold">Telefone de Contato</Label>
                          <Input
                            placeholder="Ex: (86) 99999-9999"
                            mask="phone"
                            value={termFields.phone}
                            onChange={(e) => setTermFields(prev => ({ ...prev, phone: e.target.value }))}
                            className="h-8 text-xs"
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[11px] font-semibold">Valor Estimado</Label>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="Ex: 3500.00"
                            value={termFields.deviceValue}
                            onChange={(e) => setTermFields(prev => ({ ...prev, deviceValue: e.target.value }))}
                            className="h-8 text-xs"
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[11px] font-semibold">Condição de Entrega</Label>
                          <Select 
                            value={termFields.deliveryCondition} 
                            onValueChange={(val) => setTermFields(prev => ({ ...prev, deliveryCondition: val }))}
                          >
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Novo / Lacrado">Novo / Lacrado</SelectItem>
                              <SelectItem value="Excelente estado">Excelente estado</SelectItem>
                              <SelectItem value="Bom estado">Bom estado</SelectItem>
                              <SelectItem value="Com avaria leve">Com avaria leve</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-1 sm:col-span-2">
                          <Label className="text-[11px] font-semibold">Previsão de Devolução</Label>
                          <Input
                            type="date"
                            value={termFields.expectedReturnDate}
                            onChange={(e) => setTermFields(prev => ({ ...prev, expectedReturnDate: e.target.value }))}
                            className="h-8 text-xs"
                          />
                        </div>
                      </div>

                      {/* Seleção Rápida de Acessórios */}
                      <div className="space-y-1.5 pt-1">
                        <Label className="text-[11px] font-semibold">Acessórios Inclusos</Label>
                        <div className="flex flex-wrap gap-1.5">
                          {["Carregador / Fonte", "Mochila / Case", "Mouse", "Teclado", "Cabo HDMI", "Filtro de Linha", ...termFields.accessories.filter(a => !["Carregador / Fonte", "Mochila / Case", "Mouse", "Teclado", "Cabo HDMI", "Filtro de Linha"].includes(a))].map((acc) => {
                            const isSelected = termFields.accessories.includes(acc);
                            return (
                              <button
                                key={acc}
                                type="button"
                                onClick={() => {
                                  if (isSelected) {
                                    setTermFields(prev => ({ ...prev, accessories: prev.accessories.filter(a => a !== acc) }));
                                  } else {
                                    setTermFields(prev => ({ ...prev, accessories: [...prev.accessories, acc] }));
                                  }
                                }}
                                className={cn(
                                  "px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors flex items-center gap-1",
                                  isSelected
                                    ? "bg-primary text-primary-foreground border-primary"
                                    : "bg-muted/40 text-muted-foreground border-border hover:border-primary/40"
                                )}
                              >
                                {isSelected && <Check className="w-3 h-3" />}
                                {acc}
                              </button>
                            );
                          })}
                        </div>
                        {/* Adicionar acessório customizado */}
                        <div className="flex gap-2 items-center pt-1.5">
                          <Input
                            placeholder="Adicionar outro acessório..."
                            value={customAccessory}
                            onChange={(e) => setCustomAccessory(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                const val = customAccessory.trim();
                                if (val && !termFields.accessories.includes(val)) {
                                  setTermFields(prev => ({ ...prev, accessories: [...prev.accessories, val] }));
                                  setCustomAccessory("");
                                }
                              }
                            }}
                            className="h-7 text-xs flex-1"
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              const val = customAccessory.trim();
                              if (val && !termFields.accessories.includes(val)) {
                                setTermFields(prev => ({ ...prev, accessories: [...prev.accessories, val] }));
                                setCustomAccessory("");
                              }
                            }}
                            className="h-7 text-xs px-2.5"
                          >
                            <Plus className="w-3 h-3 mr-1" />
                            Adicionar
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-1 pt-1">
                        <Label className="text-[11px] font-semibold">Observações do Termo</Label>
                        <Input
                          placeholder="Notas adicionais sobre a entrega..."
                          value={termFields.notes}
                          onChange={(e) => setTermFields(prev => ({ ...prev, notes: e.target.value }))}
                          className="h-8 text-xs"
                        />
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={isSubmitting}>
              {isSubmitting ? "Salvando..." : "Salvar"}
            </Button>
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
            setReturnCondition("");
          }
        }}
        title="Excluir Notebook"
        description="Tem certeza que deseja excluir este notebook do controle? O aparelho será desvinculado e o estoque do inventário será atualizado automaticamente."
        onConfirm={handleDelete}
      >
        <div className="p-3 bg-primary/5 rounded-lg border border-primary/20 space-y-3 mt-2 [&_input]:bg-background">
          <div 
            className="flex items-center space-x-2 cursor-pointer select-none" 
            onClick={() => setReturnWithDefect(!returnWithDefect)}
          >
            <Checkbox
              id="returnWithDefectNotebook"
              checked={returnWithDefect}
              onCheckedChange={(checked) => setReturnWithDefect(!!checked)}
            />
            <Label htmlFor="returnWithDefectNotebook" className="text-xs font-semibold cursor-pointer text-primary">
              Retornar ao inventário como <span className="font-semibold text-amber-600">Disp. c/ Avaria</span>
            </Label>
          </div>
          <div className="space-y-1">
            <Label htmlFor="notebookReturnCondition" className="text-xs">Condição de Devolução</Label>
            <Input 
              id="notebookReturnCondition"
              placeholder="Ex: Devolvido em bom estado / Fonte queimada..." 
              value={returnCondition}
              onChange={e => setReturnCondition(e.target.value)}
              className="h-8 text-xs bg-background"
            />
          </div>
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
