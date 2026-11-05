import React, { useState, useEffect } from 'react';
import { ScanLine, MoreHorizontal, Plus, Search, Edit, Trash, Copy, Check, Eye, EyeOff, Filter, Download, FileText } from 'lucide-react';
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
import { exportCollectorsReport, generateResponsibilityTermPdf } from "@/services/reportService";
import { useQueryClient } from '@tanstack/react-query';
import { cn } from "@/lib/utils";
import { isValidCpf, isValidEmail, isValidPhone } from "@/lib/masks";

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
  const [returnCondition, setReturnCondition] = useState("");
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
      toast.error("Preencha todos os campos obrigatórios do coletor!");
      return;
    }

    if (!isValidEmail(formData.email)) {
      toast.error("E-mail do coletor inválido!");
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
        toast.error("O Nº de Série / Cód. Barras é obrigatório para gerar o termo!");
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
        deviceEmail: formData.email,
        recipientName: formData.remoteUser
      } : undefined
    };
    
    try {
      let res;
      if (formData.id) {
        res = await api.put(`/collectors/${formData.id}`, payload);
      } else {
        res = await api.post('/collectors', payload);
      }
      toast.success(formData.id ? "Coletor atualizado!" : "Coletor adicionado!");

      if (termFields.generateTerm && res.data?.activeTerm) {
        try {
          await generateResponsibilityTermPdf(res.data.activeTerm);
          toast.success("Termo de Responsabilidade baixado com sucesso!");
        } catch (pdfErr) {
          console.error("Erro ao gerar PDF do termo:", pdfErr);
        }
      }

      setIsModalOpen(false);
      fetchCollectors();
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
      await api.delete(`/collectors/${itemToDelete}?${query.toString()}`);
      toast.success("Excluído com sucesso!");
      fetchCollectors();
      fetchInventory();
      queryClient.invalidateQueries({ queryKey: ['inventoryItems'] });
    } catch (e) {
      toast.error("Erro ao excluir coletor ou problema na comunicação.");
    } finally {
      setItemToDelete(null);
      setReturnWithDefect(false);
      setReturnCondition("");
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
      setTermFields({
        generateTerm: false,
        cpf: collector.activeTerm?.recipientCpf || "",
        role: collector.activeTerm?.recipientRole || "",
        sector: collector.activeTerm?.recipientSector || "",
        email: collector.activeTerm?.recipientEmail || "",
        phone: collector.activeTerm?.recipientPhone || "",
        serialOrImei: collector.activeTerm?.serialOrImei || "",
        deviceValue: collector.activeTerm?.deviceValue ? String(collector.activeTerm.deviceValue) : "",
        deliveryCondition: collector.activeTerm?.deliveryCondition || "Bom estado",
        expectedReturnDate: collector.activeTerm?.expectedReturnDate ? collector.activeTerm.expectedReturnDate.split('T')[0] : "",
        accessories: collector.activeTerm?.accessories || [],
        notes: collector.activeTerm?.notes || ""
      });
      setCustomAccessory("");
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
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
            <ScanLine className="w-8 h-8 text-primary" />
            Controle de Coletores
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
              Novo Coletor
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
                <TableHead className="text-center">Termo</TableHead>
                {(canEdit || canDelete) && <TableHead className="text-right">Ações</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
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
                    <TableCell className="text-center no-row-click" onClick={e => e.stopPropagation()}>
                      {collector.activeTerm ? (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 px-2 text-xs border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-900 dark:text-blue-300 flex items-center gap-1 mx-auto"
                          title={`Baixar Termo (${collector.activeTerm.authCode})`}
                          onClick={() => generateResponsibilityTermPdf(collector.activeTerm)}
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
                              <DropdownMenuItem onClick={() => openModal(collector)} className="cursor-pointer">
                                <Edit className="w-4 h-4 mr-2" /> Editar
                              </DropdownMenuItem>
                            )}
                            {canDelete && (
                              <DropdownMenuItem 
                                onClick={() => {
                                  setItemToDelete(collector.id);
                                  setReturnWithDefect(collector.isDefective || false);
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
            <DialogTitle>{formData.id ? "Editar Coletor" : "Novo Coletor"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            
            <div className="grid gap-2">
              <div className="flex justify-between items-center">
                <Label>Coletor <span className="text-destructive ml-0.5">*</span></Label>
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
                        {item.name} — {item.qtyAvailable} disp.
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
              <Label>Usuário Remoto</Label>
              <Input value={formData.remoteUser} onChange={e => setFormData({...formData, remoteUser: e.target.value})} placeholder="Ex: 99 - Separação" />
            </div>

            <div className="grid gap-2">
              <Label>E-mail do Coletor</Label>
              <Input type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} placeholder="Ex: coletor01@empresa.com.br" />
            </div>

            <div className="grid gap-2">
              <Label>Senha do E-mail do Coletor</Label>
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

            {/* Seção do Termo de Responsabilidade */}
            <div className="pt-3 border-t space-y-3">
              {formData.id && collectors.find(c => c.id === formData.id)?.activeTerm ? (
                <div className="p-3 bg-blue-50/70 dark:bg-blue-950/30 rounded-xl border border-blue-200 dark:border-blue-800 flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="text-xs font-semibold text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5" />
                      Termo de Responsabilidade Ativo
                    </span>
                    <p className="text-[11px] text-muted-foreground font-mono">
                      Cód: {collectors.find(c => c.id === formData.id)?.activeTerm?.authCode}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs border-blue-300 text-blue-700 hover:bg-blue-100 dark:border-blue-700 dark:text-blue-300 flex items-center gap-1"
                    onClick={() => {
                      const activeTerm = collectors.find(c => c.id === formData.id)?.activeTerm;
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
                      id="collectorGenerateTerm" 
                      checked={termFields.generateTerm} 
                      onCheckedChange={(c) => setTermFields(prev => ({ ...prev, generateTerm: c as boolean }))} 
                    />
                    <Label htmlFor="collectorGenerateTerm" className="text-xs font-semibold cursor-pointer text-primary flex items-center gap-1.5">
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
                          <Label className="text-[11px] font-semibold">E-mail do Colaborador <span className="text-destructive ml-0.5">*</span></Label>
                          <Input
                            type="email"
                            placeholder="colaborador@serrana.agr.br"
                            value={termFields.email}
                            onChange={(e) => setTermFields(prev => ({ ...prev, email: e.target.value }))}
                            className="h-8 text-xs"
                            required
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[11px] font-semibold">Telefone / Contato do Colaborador <span className="text-destructive ml-0.5">*</span></Label>
                          <Input
                            placeholder="(00) 00000-0000"
                            mask="phone"
                            value={termFields.phone}
                            onChange={(e) => setTermFields(prev => ({ ...prev, phone: e.target.value }))}
                            className="h-8 text-xs"
                            required
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[11px] font-semibold">Cargo / Função</Label>
                          <Input
                            placeholder="Ex: Separador, Conferente..."
                            value={termFields.role}
                            onChange={(e) => setTermFields(prev => ({ ...prev, role: e.target.value }))}
                            className="h-8 text-xs"
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[11px] font-semibold">Setor / Departamento</Label>
                          <Input
                            placeholder="Ex: Logística, Expedição..."
                            value={termFields.sector}
                            onChange={(e) => setTermFields(prev => ({ ...prev, sector: e.target.value }))}
                            className="h-8 text-xs"
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[11px] font-semibold">Nº de Série / Cód. Barras <span className="text-destructive ml-0.5">*</span></Label>
                          <Input
                            placeholder="Identificador do coletor..."
                            value={termFields.serialOrImei}
                            onChange={(e) => setTermFields(prev => ({ ...prev, serialOrImei: e.target.value }))}
                            className="h-8 text-xs"
                            required
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[11px] font-semibold">Valor Estimado</Label>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="Ex: 4000.00"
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
                          {["Pistola / Grip", "Carregador / Berço", "Cabo de Comunicação", "Bateria Extra", "Capa Protetora", "Alça de Mão", ...termFields.accessories.filter(a => !["Pistola / Grip", "Carregador / Berço", "Cabo de Comunicação", "Bateria Extra", "Capa Protetora", "Alça de Mão"].includes(a))].map((acc) => {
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
        title="Excluir Coletor"
        description="Tem certeza que deseja excluir este coletor do controle? O aparelho será desvinculado e o estoque do inventário será atualizado automaticamente."
        onConfirm={handleDelete}
      >
        <div className="p-3 bg-primary/5 rounded-lg border border-primary/20 space-y-3 mt-2 [&_input]:bg-background">
          <div 
            className="flex items-center space-x-2 cursor-pointer select-none" 
            onClick={() => setReturnWithDefect(!returnWithDefect)}
          >
            <Checkbox
              id="returnWithDefectCollector"
              checked={returnWithDefect}
              onCheckedChange={(checked) => setReturnWithDefect(!!checked)}
            />
            <Label htmlFor="returnWithDefectCollector" className="text-xs font-semibold cursor-pointer text-primary">
              Retornar ao inventário como <span className="font-semibold text-amber-600">Disp. c/ Avaria</span>
            </Label>
          </div>
          <div className="space-y-1">
            <Label htmlFor="collectorReturnCondition" className="text-xs">Condição de Devolução</Label>
            <Input 
              id="collectorReturnCondition"
              placeholder="Ex: Devolvido em bom estado / Gatilho quebrado..." 
              value={returnCondition}
              onChange={e => setReturnCondition(e.target.value)}
              className="h-8 text-xs bg-background"
            />
          </div>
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
