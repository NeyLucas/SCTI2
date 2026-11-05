import React, { useState, useEffect } from 'react';
import { Smartphone, MoreHorizontal, Plus, Search, Edit, Trash, Copy, Check, Eye, EyeOff, Filter, Download, FileText } from 'lucide-react';
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
import { useQueryClient } from '@tanstack/react-query';
import { exportMobilesReport, generateResponsibilityTermPdf } from "@/services/reportService";
import { cn } from "@/lib/utils";
import { isValidCpf, isValidEmail, isValidPhone } from "@/lib/masks";

export function Mobiles() {
  const queryClient = useQueryClient();
  const [mobiles, setMobiles] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);
  const [inventorySettings, setInventorySettings] = useState<{ mobileCat: string; tabletCat: string }>({
    mobileCat: '',
    tabletCat: ''
  });
  const { canCreate, canEdit, canDelete } = usePermissions("devices");

  // Filtros Avançados
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [branchFilter, setBranchFilter] = useState("ALL");
  const [defectiveFilter, setDefectiveFilter] = useState("ALL");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [returnWithDefect, setReturnWithDefect] = useState(false);
  const [returnCondition, setReturnCondition] = useState("");
  
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedMobile, setSelectedMobile] = useState<any>(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const { user } = useAuth();

  const [formData, setFormData] = useState({
    id: "",
    name: "",
    type: "CELULAR",
    userName: "",
    rca: "",
    email: "",
    emailPassword: "",
    number: "",
    isDefective: false,
    branchId: ""
  });

  // Campos do Termo de Responsabilidade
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
    fetchMobiles();
    fetchBranches();
    fetchInventory();
    fetchSettings();
  }, []);

  const fetchMobiles = async () => {
    try {
      const res = await api.get('/mobiles');
      setMobiles(res.data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchBranches = async () => {
    try {
      const res = await api.get('/branches');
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
      const res = await api.get('/settings?keys=INVENTORY_CATEGORY_MOBILE,INVENTORY_CATEGORY_TABLET');
      let mobileCat = '';
      let tabletCat = '';
      res.data.forEach((s: any) => {
        if (s.key === 'INVENTORY_CATEGORY_MOBILE') mobileCat = s.value;
        if (s.key === 'INVENTORY_CATEGORY_TABLET') tabletCat = s.value;
      });
      setInventorySettings({ mobileCat, tabletCat });
    } catch (e) {
      console.error(e);
    }
  };

  // Modelos disponíveis de acordo com o tipo selecionado
  const activeCategoryId = formData.type === 'CELULAR' ? inventorySettings.mobileCat : inventorySettings.tabletCat;
  const availableInventoryModels = inventoryItems.filter(item => activeCategoryId && item.categoryId === activeCategoryId);

  const handleSave = async () => {
    if (!formData.type || !formData.branchId || !formData.userName || !formData.email || !formData.emailPassword) {
      toast.error("Preencha todos os campos obrigatórios do aparelho!");
      return;
    }

    if (!isValidEmail(formData.email)) {
      toast.error("O E-mail da conta do aparelho informado é inválido!");
      return;
    }

    if (formData.number && !isValidPhone(formData.number)) {
      toast.error("O número de linha/chip do aparelho informado é inválido!");
      return;
    }

    if (termFields.generateTerm) {
      if (!termFields.cpf.trim() || !isValidCpf(termFields.cpf)) {
        toast.error("O CPF do colaborador é obrigatório e deve ser válido!");
        return;
      }
      if (!termFields.email.trim() || !isValidEmail(termFields.email)) {
        toast.error("O E-mail do colaborador é obrigatório e deve ser válido!");
        return;
      }
      if (!termFields.phone.trim() || !isValidPhone(termFields.phone)) {
        toast.error("O Telefone/Contato do colaborador é obrigatório e deve ser válido!");
        return;
      }
      if (!termFields.serialOrImei.trim()) {
        toast.error("O IMEI / Nº de Série é obrigatório para gerar o termo!");
        return;
      }
    }

    if (isSubmitting) return;
    setIsSubmitting(true);
    
    const payload = { 
      ...formData, 
      branchId: formData.branchId,
      termData: termFields.generateTerm ? {
        ...termFields,
        chipNumber: formData.number,
        deviceEmail: formData.email,
        email: termFields.email.trim(),
        phone: termFields.phone.trim(),
        recipientName: formData.userName
      } : undefined
    };

    try {
      let res;
      if (formData.id) {
        res = await api.put(`/mobiles/${formData.id}`, payload);
      } else {
        res = await api.post('/mobiles', payload);
      }
      toast.success(formData.id ? "Aparelho atualizado!" : "Aparelho adicionado!");

      if (termFields.generateTerm && res.data?.activeTerm) {
        try {
          await generateResponsibilityTermPdf(res.data.activeTerm);
          toast.success("Termo de Responsabilidade baixado com sucesso!");
        } catch (pdfErr) {
          console.error("Erro ao gerar PDF do termo:", pdfErr);
        }
      }

      setIsModalOpen(false);
      fetchMobiles();
      fetchInventory(); // Atualiza estoque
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
      await api.delete(`/mobiles/${itemToDelete}?${query.toString()}`);
      toast.success("Excluído com sucesso!");
      fetchMobiles();
      fetchInventory();
      queryClient.invalidateQueries({ queryKey: ['inventoryItems'] });
    } catch (e) {
      toast.error("Erro ao excluir aparelho ou falha na comunicação.");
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

  const openModal = (mobile?: any) => {
    setShowPassword(false);
    if (mobile) {
      const catId = mobile.type === 'CELULAR' ? inventorySettings.mobileCat : inventorySettings.tabletCat;
      const models = inventoryItems.filter(i => catId && i.categoryId === catId);
      const isKnownModel = models.some(m => m.name === mobile.name);
      setCustomModelMode(!isKnownModel && models.length > 0);

      setFormData({
        ...mobile,
        emailPassword: mobile.emailPassword || ""
      });
      setTermFields({
        generateTerm: false,
        cpf: mobile.activeTerm?.recipientCpf || "",
        role: mobile.activeTerm?.recipientRole || "",
        sector: mobile.activeTerm?.recipientSector || "",
        email: mobile.activeTerm?.recipientEmail || "",
        phone: mobile.activeTerm?.recipientPhone || "",
        serialOrImei: mobile.activeTerm?.serialOrImei || "",
        deviceValue: mobile.activeTerm?.deviceValue ? String(mobile.activeTerm.deviceValue) : "",
        deliveryCondition: mobile.activeTerm?.deliveryCondition || "Bom estado",
        expectedReturnDate: mobile.activeTerm?.expectedReturnDate ? mobile.activeTerm.expectedReturnDate.split('T')[0] : "",
        accessories: mobile.activeTerm?.accessories || [],
        notes: mobile.activeTerm?.notes || ""
      });
      setCustomAccessory("");
    } else {
      setCustomModelMode(false);
      setFormData({
        id: "",
        name: "",
        type: "CELULAR",
        userName: "",
        rca: "",
        email: "",
        emailPassword: "",
        number: "",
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

  // Filtragem dos aparelhos
  const filtered = mobiles.filter(m => {
    const searchLower = search.toLowerCase();
    const matchesSearch = 
      !search ||
      (m.name || "").toLowerCase().includes(searchLower) ||
      (m.userName || "").toLowerCase().includes(searchLower) ||
      (m.rca || "").toLowerCase().includes(searchLower) ||
      (m.number || "").toLowerCase().includes(searchLower) ||
      (m.email || "").toLowerCase().includes(searchLower);

    const matchesType = typeFilter === "ALL" || m.type === typeFilter;
    const matchesBranch = branchFilter === "ALL" || m.branchId === branchFilter;
    const matchesDefective = 
      defectiveFilter === "ALL" || 
      (defectiveFilter === "YES" ? m.isDefective : !m.isDefective);

    return matchesSearch && matchesType && matchesBranch && matchesDefective;
  });

  const handleExportMobiles = async (format: "pdf" | "excel", filters: FilterOptions) => {
    let target = [...mobiles];

    if (filters.search) {
      const term = filters.search.toLowerCase();
      target = target.filter(m =>
        (m.name || "").toLowerCase().includes(term) ||
        (m.userName || "").toLowerCase().includes(term) ||
        (m.rca || "").toLowerCase().includes(term) ||
        (m.number || "").toLowerCase().includes(term) ||
        (m.email || "").toLowerCase().includes(term)
      );
    }
    if (filters.branchId && filters.branchId !== "ALL") {
      target = target.filter(m => m.branchId === filters.branchId);
    }
    if (filters.typeOrCategory && filters.typeOrCategory !== "ALL") {
      target = target.filter(m => m.type === filters.typeOrCategory);
    }
    if (filters.status && filters.status !== "ALL") {
      if (filters.status === "NORMAL") target = target.filter(m => !m.isDefective);
      if (filters.status === "DEFECTIVE") target = target.filter(m => m.isDefective);
    }

    const summaryParts: string[] = [];
    if (filters.typeOrCategory && filters.typeOrCategory !== "ALL") {
      summaryParts.push(`Tipo: ${filters.typeOrCategory === "TABLET" ? "Tablets" : "Celulares"}`);
    } else {
      summaryParts.push("Tipos: Celulares & Tablets");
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

    await exportMobilesReport({
      mobiles: target,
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
            <Smartphone className="w-8 h-8 text-primary" />
            Controle de Celulares & Tablets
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
              Novo Aparelho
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
              placeholder="Filtrar por usuário, RCA, aparelho, número, email..."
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
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="flex-1 min-w-[130px] h-9 text-xs bg-background">
                <SelectValue placeholder="Tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todos os Tipos</SelectItem>
                <SelectItem value="CELULAR">Celular</SelectItem>
                <SelectItem value="TABLET">Tablet</SelectItem>
              </SelectContent>
            </Select>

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

            {(search || typeFilter !== "ALL" || branchFilter !== "ALL" || defectiveFilter !== "ALL") && (
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => {
                  setSearch("");
                  setTypeFilter("ALL");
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
                <TableHead>Aparelho</TableHead>
                <TableHead className="hidden md:table-cell">Tipo</TableHead>
                <TableHead className="hidden sm:table-cell">Filial</TableHead>
                <TableHead>Usuário / RCA</TableHead>
                <TableHead className="hidden sm:table-cell">Número</TableHead>
                <TableHead className="hidden md:table-cell">Email</TableHead>
                <TableHead className="text-center hidden md:table-cell">Avaria?</TableHead>
                <TableHead className="text-center">Termo</TableHead>
                {(canEdit || canDelete) && <TableHead className="text-right">Ações</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                    Nenhum aparelho encontrado com os filtros selecionados.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((mobile) => (
                  <TableRow 
                    key={mobile.id}
                    className="cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={(e) => {
                      const target = e.target as HTMLElement;
                      if (target.closest('button, a, input, [role="menuitem"], .no-row-click')) return;
                      setSelectedMobile(mobile);
                      setDetailsModalOpen(true);
                    }}
                  >
                    <TableCell className="font-medium">{mobile.name}</TableCell>
                    <TableCell className="hidden md:table-cell">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium border bg-transparent">
                        {mobile.type}
                      </span>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">{mobile.branch?.name || "-"}</TableCell>
                    <TableCell>{mobile.userName} {mobile.rca ? `(${mobile.rca})` : ""}</TableCell>
                    <TableCell className="hidden sm:table-cell">{mobile.number || "-"}</TableCell>
                    <TableCell className="hidden md:table-cell" onClick={e => e.stopPropagation()}>
                      {mobile.email ? (
                        <div className="flex items-center gap-2">
                          <span>{mobile.email}</span>
                          {mobile.emailPassword && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 text-muted-foreground hover:text-foreground"
                              onClick={(e) => { e.stopPropagation(); copyToClipboard(mobile.emailPassword, mobile.id); }}
                              title="Copiar Senha do Email"
                            >
                              {copiedId === mobile.id ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
                            </Button>
                          )}
                        </div>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell className="text-center hidden md:table-cell">
                      {mobile.isDefective ? (
                        <span className="text-destructive font-bold text-sm">SIM</span>
                      ) : (
                        <span className="text-green-600 font-medium text-sm">NÃO</span>
                      )}
                    </TableCell>
                    <TableCell className="text-center no-row-click" onClick={e => e.stopPropagation()}>
                      {mobile.activeTerm ? (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 px-2 text-xs border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-900 dark:text-blue-300 flex items-center gap-1 mx-auto"
                          title={`Baixar Termo (${mobile.activeTerm.authCode})`}
                          onClick={() => generateResponsibilityTermPdf(mobile.activeTerm)}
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
                              <DropdownMenuItem onClick={() => openModal(mobile)} className="cursor-pointer">
                                <Edit className="w-4 h-4 mr-2" /> Editar
                              </DropdownMenuItem>
                            )}
                            {canDelete && (
                              <DropdownMenuItem 
                                onClick={() => {
                                  setItemToDelete(mobile.id);
                                  setReturnWithDefect(mobile.isDefective || false);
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
            <DialogTitle>{formData.id ? "Editar Aparelho" : "Novo Aparelho"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            
            {!formData.id && (
              <div className="grid gap-2">
                <Label>Tipo <span className="text-destructive ml-0.5">*</span></Label>
                <RadioGroup 
                  value={formData.type} 
                  onValueChange={v => {
                    setFormData({ ...formData, type: v, name: "" });
                    setCustomModelMode(false);
                  }}
                  className="flex space-x-4"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="CELULAR" id="t-celular" />
                    <Label htmlFor="t-celular" className="cursor-pointer">Celular</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="TABLET" id="t-tablet" />
                    <Label htmlFor="t-tablet" className="cursor-pointer">Tablet</Label>
                  </div>
                </RadioGroup>
              </div>
            )}

            <div className="grid gap-2">
              <div className="flex justify-between items-center">
                <Label>Filial {termFields.generateTerm && <span className="text-destructive ml-0.5">*</span>}</Label>
              </div>
                
              <Select
                value={formData.branchId}
                onValueChange={(val) => setFormData({ ...formData, branchId: val })}
              >
                <SelectTrigger className="bg-background">
                  <SelectValue placeholder="Selecione a filial" />
                </SelectTrigger>
                <SelectContent>
                  {branches.map((b: any) => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <div className="flex justify-between items-center">
                <Label>Aparelho <span className="text-destructive ml-0.5">*</span></Label>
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
                  placeholder={availableInventoryModels.length === 0 ? "Nenhum modelo no inventário. Digite ex: Galaxy A15" : "Digite o modelo..."} 
                />
              )}
            </div>

            <div className="grid grid-cols-[1fr_130px] gap-4">
              <div className="grid gap-2">
                <Label>Usuário <span className="text-destructive ml-0.5">*</span></Label>
                <Input value={formData.userName} onChange={e => setFormData({...formData, userName: e.target.value})} placeholder="Ex: João Silva" />
              </div>
              <div className="grid gap-2">
                <Label>RCA</Label>
                <Input mask="numeric" value={formData.rca} onChange={e => setFormData({...formData, rca: e.target.value})} placeholder="Ex: 123" />
              </div>
            </div>

            <div className="grid gap-2">
              <Label>Número da Linha / Chip do Aparelho</Label>
              <Input mask="phone" value={formData.number} onChange={e => setFormData({...formData, number: e.target.value})} placeholder="Ex: (00) 90000-0000" />
            </div>

            <div className="grid gap-2">
              <Label>E-mail do Aparelho</Label>
              <Input type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} placeholder="Ex: aparelho@empresa.com.br" />
            </div>

            <div className="grid gap-2">
              <Label>Senha do E-mail do Aparelho</Label>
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
                Este aparelho apresenta avaria / está em manutenção
              </Label>
            </div>

            {/* Seção do Termo de Responsabilidade */}
            <div className="pt-3 border-t space-y-3">
              {formData.id && mobiles.find(m => m.id === formData.id)?.activeTerm ? (
                <div className="p-3 bg-blue-50/70 dark:bg-blue-950/30 rounded-xl border border-blue-200 dark:border-blue-800 flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="text-xs font-semibold text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5" />
                      Termo de Responsabilidade Ativo
                    </span>
                    <p className="text-[11px] text-muted-foreground font-mono">
                      Cód: {mobiles.find(m => m.id === formData.id)?.activeTerm?.authCode}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs border-blue-300 text-blue-700 hover:bg-blue-100 dark:border-blue-700 dark:text-blue-300 flex items-center gap-1"
                    onClick={() => {
                      const activeTerm = mobiles.find(m => m.id === formData.id)?.activeTerm;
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
                      id="mobileGenerateTerm" 
                      checked={termFields.generateTerm} 
                      onCheckedChange={(c) => setTermFields(prev => ({ ...prev, generateTerm: c as boolean }))} 
                    />
                    <Label htmlFor="mobileGenerateTerm" className="text-xs font-semibold cursor-pointer text-primary flex items-center gap-1.5">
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
                            mask="cpf"
                            placeholder="000.000.000-00"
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
                            mask="phone"
                            placeholder="(00) 00000-0000"
                            value={termFields.phone}
                            onChange={(e) => setTermFields(prev => ({ ...prev, phone: e.target.value }))}
                            className="h-8 text-xs"
                            required
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[11px] font-semibold">Cargo / Função</Label>
                          <Input
                            placeholder="Ex: Vendedor, Supervisor..."
                            value={termFields.role}
                            onChange={(e) => setTermFields(prev => ({ ...prev, role: e.target.value }))}
                            className="h-8 text-xs"
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[11px] font-semibold">Setor / Departamento</Label>
                          <Input
                            placeholder="Ex: Comercial, Vendas..."
                            value={termFields.sector}
                            onChange={(e) => setTermFields(prev => ({ ...prev, sector: e.target.value }))}
                            className="h-8 text-xs"
                          />
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[11px] font-semibold">IMEI / Nº de Série <span className="text-destructive ml-0.5">*</span></Label>
                          <Input
                            placeholder="Identificador do aparelho..."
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
                            placeholder="Ex: 1200.00"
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
                          {["Carregador", "Cabo USB", "Capa de Proteção", "Película", "Fone de Ouvido", ...termFields.accessories.filter(a => !["Carregador", "Cabo USB", "Capa de Proteção", "Película", "Fone de Ouvido"].includes(a))].map((acc) => {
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
        title="Excluir Aparelho"
        description="Tem certeza que deseja excluir este aparelho do controle? O aparelho será desvinculado do funcionário e o estoque do inventário será atualizado automaticamente."
        onConfirm={handleDelete}
      >
        <div className="p-3 bg-primary/5 rounded-lg border border-primary/20 space-y-3 mt-2 [&_input]:bg-background">
          <div 
            className="flex items-center space-x-2 cursor-pointer select-none" 
            onClick={() => setReturnWithDefect(!returnWithDefect)}
          >
            <Checkbox
              id="returnWithDefectMobile"
              checked={returnWithDefect}
              onCheckedChange={(checked) => setReturnWithDefect(!!checked)}
            />
            <Label htmlFor="returnWithDefectMobile" className="text-xs font-semibold cursor-pointer text-primary">
              Retornar ao inventário como <span className="font-semibold text-amber-600">Disp. c/ Avaria</span>
            </Label>
          </div>
          <div className="space-y-1">
            <Label htmlFor="mobileReturnCondition" className="text-xs">Condição de Devolução</Label>
            <Input 
              id="mobileReturnCondition"
              placeholder="Ex: Devolvido em bom estado / Tela trincada..." 
              value={returnCondition}
              onChange={e => setReturnCondition(e.target.value)}
              className="h-8 text-xs bg-background"
            />
          </div>
        </div>
      </ConfirmDialog>

      {selectedMobile && (
        <DetailsModal
          isOpen={detailsModalOpen}
          onClose={() => setDetailsModalOpen(false)}
          title={selectedMobile.name}
          description={selectedMobile.type}
          details={[
            { label: "Usuário", value: selectedMobile.rca ? `${selectedMobile.userName} — RCA ${selectedMobile.rca}` : selectedMobile.userName },
            { label: "Filial", value: selectedMobile.branch?.name || "Nenhuma" },
            { label: "Número", value: selectedMobile.number || "Nenhum" },
            { 
              label: "Email", 
              value: selectedMobile.email ? (
                <div className="flex flex-col gap-1">
                  <span>{selectedMobile.email}</span>
                  {selectedMobile.emailPassword && (
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">Senha: {showPassword ? selectedMobile.emailPassword : '••••••••'}</span>
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setShowPassword(!showPassword)}>
                        {showPassword ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      </Button>
                      <Button variant="ghost" size="icon" className="h-6 w-6 ml-1 flex-shrink-0" onClick={() => copyToClipboard(selectedMobile.emailPassword, selectedMobile.id)} title="Copiar Senha do Email">
                        {copiedId === selectedMobile.id ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3 text-muted-foreground" />}
                      </Button>
                    </div>
                  )}
                </div>
              ) : "Nenhum"
            },
            { label: "Avaria?", value: selectedMobile.isDefective ? <span className="text-destructive font-bold text-sm">SIM</span> : <span className="text-green-600 font-medium text-sm">NÃO</span> }
          ]}
        />
      )}

      <ExportReportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        module="mobiles"
        title="Exportar Relatório de Celulares & Tablets"
        branches={branches}
        initialFilters={{
          branchId: branchFilter,
          typeOrCategory: typeFilter,
          status: defectiveFilter === "YES" ? "DEFECTIVE" : defectiveFilter === "NO" ? "NORMAL" : "ALL",
          search: search,
        }}
        filteredCount={filtered.length}
        onExport={handleExportMobiles}
      />
    </div>
  );
}
