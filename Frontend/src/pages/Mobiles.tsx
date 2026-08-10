import React, { useState, useEffect } from 'react';
import { Smartphone, MoreHorizontal, Plus, Search, Edit, Trash, Copy, Check, Eye, EyeOff, Filter } from 'lucide-react';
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

export function Mobiles() {
  const [mobiles, setMobiles] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);
  const [inventorySettings, setInventorySettings] = useState<{ mobileCat: string; tabletCat: string }>({
    mobileCat: '',
    tabletCat: ''
  });

  // Filtros Avançados
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [branchFilter, setBranchFilter] = useState("ALL");
  const [defectiveFilter, setDefectiveFilter] = useState("ALL");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [returnWithDefect, setReturnWithDefect] = useState(false);

  const [customBranchMode, setCustomBranchMode] = useState(false);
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
      const res = await fetch('http://localhost:3000/api/mobiles');
      if (res.ok) setMobiles(await res.json());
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
      const res = await fetch('http://localhost:3000/api/inventory/items');
      if (res.ok) setInventoryItems(await res.json());
    } catch (e) {
      console.error(e);
    }
  };

  const fetchSettings = async () => {
    try {
      const res = await fetch('http://localhost:3000/api/settings?keys=INVENTORY_CATEGORY_MOBILE,INVENTORY_CATEGORY_TABLET');
      if (res.ok) {
        const data = await res.json();
        let mobileCat = '';
        let tabletCat = '';
        data.forEach((s: any) => {
          if (s.key === 'INVENTORY_CATEGORY_MOBILE') mobileCat = s.value;
          if (s.key === 'INVENTORY_CATEGORY_TABLET') tabletCat = s.value;
        });
        setInventorySettings({ mobileCat, tabletCat });
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Modelos disponíveis de acordo com o tipo selecionado
  const activeCategoryId = formData.type === 'CELULAR' ? inventorySettings.mobileCat : inventorySettings.tabletCat;
  const availableInventoryModels = inventoryItems.filter(item => activeCategoryId && item.categoryId === activeCategoryId);

  const handleSave = async () => {
    if (!formData.type || (!customBranchMode && !formData.branchId) || (customBranchMode && !newBranchName.trim()) || !formData.userName || !formData.email || !formData.emailPassword) {
      toast.error("Preencha todos os campos obrigatórios!");
      return;
    }
    
    let finalBranchId = formData.branchId;

    if (customBranchMode && newBranchName.trim()) {
      try {
        const res = await api.post('/branches', { name: newBranchName.trim() });
        finalBranchId = res.data.id;
        setBranches([...branches, res.data]); // Update local list immediately
      } catch (err) {
        toast.error("Erro ao criar a nova filial.");
        return;
      }
    }

    const payload = { ...formData, branchId: finalBranchId };

    const method = formData.id ? "PUT" : "POST";
    const url = formData.id ? `http://localhost:3000/api/mobiles/${formData.id}` : `http://localhost:3000/api/mobiles`;

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        toast.success(formData.id ? "Aparelho atualizado!" : "Aparelho adicionado!");
        setIsModalOpen(false);
        fetchMobiles();
        fetchInventory(); // Atualiza estoque
      } else {
        toast.error("Erro ao salvar aparelho.");
      }
    } catch (e) {
      toast.error("Erro na comunicação com o servidor.");
    }
  };

  const handleDelete = async () => {
    if (!itemToDelete) return;
    try {
      const res = await fetch(`http://localhost:3000/api/mobiles/${itemToDelete}?returnWithDefect=${returnWithDefect}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success("Excluído com sucesso!");
        fetchMobiles();
        fetchInventory();
      } else {
        toast.error("Erro ao excluir aparelho.");
      }
    } catch (e) {
      toast.error("Erro na comunicação com o servidor.");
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
    setCustomBranchMode(false);
    setNewBranchName("");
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
        <Button onClick={() => openModal()}>
          <Plus className="w-4 h-4 mr-2" />
          Novo Aparelho
        </Button>
      </div>

      {/* Barra de Filtros Avançados */}
      <div className="flex flex-wrap items-center gap-3 bg-card p-4 rounded-xl border shadow-sm">
        <div className="flex-1 min-w-[240px]">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Filtrar por usuário, RCA, aparelho, número, email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 bg-background border-border"
            />
          </div>
        </div>

        <div className="w-[140px]">
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="bg-background border-border">
              <SelectValue placeholder="Tipo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Todos os Tipos</SelectItem>
              <SelectItem value="CELULAR">Celular</SelectItem>
              <SelectItem value="TABLET">Tablet</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="w-[180px]">
          <Select value={branchFilter} onValueChange={setBranchFilter}>
            <SelectTrigger className="bg-background border-border">
              <SelectValue placeholder="Filial" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Todas as Filiais</SelectItem>
              {branches.map(b => (
                <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="w-[160px]">
          <Select value={defectiveFilter} onValueChange={setDefectiveFilter}>
            <SelectTrigger className="bg-background border-border">
              <SelectValue placeholder="Avaria" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Avaria: Todas</SelectItem>
              <SelectItem value="YES">Com Avaria</SelectItem>
              <SelectItem value="NO">Sem Avaria</SelectItem>
            </SelectContent>
          </Select>
        </div>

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
            className="text-muted-foreground hover:text-foreground"
          >
            Limpar filtros
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Aparelho</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Filial</TableHead>
                <TableHead>Usuário / RCA</TableHead>
                <TableHead>Número</TableHead>
                <TableHead>Email</TableHead>
                <TableHead className="text-center">Avaria?</TableHead>
                <TableHead className="text-right">Ações</TableHead>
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
                  <TableRow key={mobile.id}>
                    <TableCell className="font-medium">{mobile.name}</TableCell>
                    <TableCell>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium border bg-transparent">
                        {mobile.type}
                      </span>
                    </TableCell>
                    <TableCell>{mobile.branch?.name || "-"}</TableCell>
                    <TableCell>{mobile.userName} {mobile.rca ? `(${mobile.rca})` : ""}</TableCell>
                    <TableCell>{mobile.number || "-"}</TableCell>
                    <TableCell>
                      {mobile.email ? (
                        <div className="flex items-center gap-2">
                          <span>{mobile.email}</span>
                          {mobile.emailPassword && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 text-muted-foreground hover:text-foreground"
                              onClick={() => copyToClipboard(mobile.emailPassword, mobile.id)}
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
                    <TableCell className="text-center">
                      {mobile.isDefective ? (
                        <span className="text-destructive font-bold text-sm">SIM</span>
                      ) : (
                        <span className="text-green-600 font-medium text-sm">NÃO</span>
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
                          <DropdownMenuItem onClick={() => openModal(mobile)} className="cursor-pointer">
                            <Edit className="w-4 h-4 mr-2" /> Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            onClick={() => {
                              setItemToDelete(mobile.id);
                              setReturnWithDefect(mobile.isDefective || false);
                            }} 
                            className="cursor-pointer text-destructive focus:bg-destructive/10"
                          >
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

      {/* Modal de Cadastro / Edição */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{formData.id ? "Editar Aparelho" : "Novo Aparelho"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Tipo</Label>
                <Select 
                  value={formData.type} 
                  onValueChange={v => {
                    setFormData({ ...formData, type: v, name: "" });
                    setCustomModelMode(false);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CELULAR">Celular</SelectItem>
                    <SelectItem value="TABLET">Tablet</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <div className="flex justify-between items-center">
                  <Label>Filial</Label>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomBranchMode(!customBranchMode);
                      if (!customBranchMode) {
                        setFormData({...formData, branchId: ''});
                      } else {
                        setNewBranchName('');
                      }
                    }}
                    className="text-xs text-primary hover:underline"
                  >
                    {customBranchMode ? "Selecionar Existente" : "Criar Nova"}
                  </button>
                </div>
                
                {customBranchMode ? (
                  <Input 
                    placeholder="Nome da nova filial..." 
                    value={newBranchName}
                    onChange={(e) => setNewBranchName(e.target.value)}
                    required
                  />
                ) : (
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
                )}
              </div>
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
    </div>
  );
}
