import React, { useState, useEffect } from 'react';
import { Smartphone, MoreHorizontal, Plus, Search, Edit, Trash, Copy, Check, Eye, EyeOff, Filter, Download } from 'lucide-react';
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
import { exportMobilesReport } from "@/services/reportService";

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
  
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedMobile, setSelectedMobile] = useState<any>(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const { user } = useAuth();

    const [newBranchName, setNewBranchName] = useState("");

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
      toast.error("Preencha todos os campos obrigatórios!");
      return;
    }
    
    let finalBranchId = formData.branchId;



    const payload = { ...formData, branchId: finalBranchId };

    try {
      if (formData.id) {
        await api.put(`/mobiles/${formData.id}`, payload);
      } else {
        await api.post('/mobiles', payload);
      }
      toast.success(formData.id ? "Aparelho atualizado!" : "Aparelho adicionado!");
      setIsModalOpen(false);
      fetchMobiles();
      fetchInventory(); // Atualiza estoque
      queryClient.invalidateQueries({ queryKey: ['inventoryItems'] });
    } catch (e) {
      toast.error("Erro na comunicação com o servidor.");
    }
  };

  const handleDelete = async () => {
    if (!itemToDelete) return;
    try {
      await api.delete(`/mobiles/${itemToDelete}?returnWithDefect=${returnWithDefect}`);
      toast.success("Excluído com sucesso!");
      fetchMobiles();
      fetchInventory();
      queryClient.invalidateQueries({ queryKey: ['inventoryItems'] });
    } catch (e) {
      toast.error("Erro ao excluir aparelho ou falha na comunicação.");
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
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Smartphone className="w-8 h-8 text-primary" />
            Controle de Celulares & Tablets
          </h1>
          <p className="text-muted-foreground mt-1">
            Gerenciamento de Celulares e Tablets corporativos em uso.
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
              Novo Aparelho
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
                {(canEdit || canDelete) && <TableHead className="text-right">Ações</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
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
            <DialogTitle>{formData.id ? "Editar Aparelho" : "Novo Aparelho"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            
            {!formData.id && (
              <div className="grid gap-2">
                <Label>Tipo</Label>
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
                <Label>Filial</Label>
                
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
                <Label>Aparelho</Label>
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
                  placeholder={availableInventoryModels.length === 0 ? "Nenhum modelo no inventário. Digite ex: Galaxy A15" : "Digite o modelo..."} 
                />
              )}
            </div>

            <div className="grid grid-cols-[1fr_130px] gap-4">
              <div className="grid gap-2">
                <Label>Usuário</Label>
                <Input value={formData.userName} onChange={e => setFormData({...formData, userName: e.target.value})} placeholder="Ex: João Silva" />
              </div>
              <div className="grid gap-2">
                <Label>RCA (Opcional)</Label>
                <Input value={formData.rca} onChange={e => setFormData({...formData, rca: e.target.value})} placeholder="Ex: 123" />
              </div>
            </div>

            <div className="grid gap-2">
              <Label>Número da Linha (Opcional)</Label>
              <Input value={formData.number} onChange={e => setFormData({...formData, number: e.target.value})} placeholder="Ex: (00) 90000-0000" />
            </div>

            <div className="grid gap-2">
              <Label>Email</Label>
              <Input type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} placeholder="Ex: usuario@empresa.com.br" />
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
                Este aparelho apresenta avaria / está em manutenção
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
        title="Excluir Aparelho"
        description="Tem certeza que deseja excluir este aparelho do controle? O aparelho será desvinculado do funcionário e o estoque do inventário será atualizado automaticamente."
        onConfirm={handleDelete}
      >
        <div 
          className="flex items-center space-x-2 pt-2 cursor-pointer select-none" 
          onClick={() => setReturnWithDefect(!returnWithDefect)}
        >
          <Checkbox
            id="returnWithDefectMobile"
            checked={returnWithDefect}
            onCheckedChange={(checked) => setReturnWithDefect(!!checked)}
          />
          <Label htmlFor="returnWithDefectMobile" className="text-sm font-medium cursor-pointer text-foreground">
            Retornar ao inventário como <span className="font-semibold text-amber-600">Disp. c/ Avaria</span>
          </Label>
        </div>
      </ConfirmDialog>

      {selectedMobile && (
        <DetailsModal
          isOpen={detailsModalOpen}
          onClose={() => setDetailsModalOpen(false)}
          title={selectedMobile.name}
          description={selectedMobile.type}
          details={[
            { label: "Usuário", value: `${selectedMobile.userName} ${selectedMobile.rca ? `(${selectedMobile.rca})` : ""}` },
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
