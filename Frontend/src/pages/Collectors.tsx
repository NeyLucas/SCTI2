import React, { useState, useEffect } from 'react';
import { ScanLine, MoreHorizontal, Plus, Search, Edit, Trash, Copy, Check, Eye, EyeOff } from 'lucide-react';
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

export function Collectors() {
  const [collectors, setCollectors] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);
  const [collectorCategory, setCollectorCategory] = useState<string>("");

  // Filtros Avançados
  const [search, setSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState("ALL");
  const [defectiveFilter, setDefectiveFilter] = useState("ALL");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [returnWithDefect, setReturnWithDefect] = useState(false);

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
      const res = await fetch('http://localhost:3000/api/collectors');
      if (res.ok) setCollectors(await res.json());
    } catch (e) {
      console.error(e);
    }
  };

  const fetchBranches = async () => {
    try {
      const res = await fetch('http://localhost:3000/api/admin/branches', {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) setBranches(await res.json());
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
      const res = await fetch('http://localhost:3000/api/settings?keys=INVENTORY_CATEGORY_COLLECTOR');
      if (res.ok) {
        const data = await res.json();
        data.forEach((s: any) => {
          if (s.key === 'INVENTORY_CATEGORY_COLLECTOR') setCollectorCategory(s.value);
        });
      }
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
    
    const method = formData.id ? "PUT" : "POST";
    const url = formData.id ? `http://localhost:3000/api/collectors/${formData.id}` : `http://localhost:3000/api/collectors`;

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      if (res.ok) {
        toast.success(formData.id ? "Coletor atualizado!" : "Coletor adicionado!");
        setIsModalOpen(false);
        fetchCollectors();
        fetchInventory();
      } else {
        toast.error("Erro ao salvar coletor.");
      }
    } catch (e) {
      toast.error("Erro na comunicação com o servidor.");
    }
  };

  const handleDelete = async () => {
    if (!itemToDelete) return;
    try {
      const res = await fetch(`http://localhost:3000/api/collectors/${itemToDelete}?returnWithDefect=${returnWithDefect}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success("Excluído com sucesso!");
        fetchCollectors();
        fetchInventory();
      } else {
        toast.error("Erro ao excluir coletor.");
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
        <Button onClick={() => openModal()}>
          <Plus className="w-4 h-4 mr-2" />
          Novo Coletor
        </Button>
      </div>

      {/* Barra de Filtros Avançados */}
      <div className="flex flex-wrap items-center gap-3 bg-card p-4 rounded-xl border shadow-sm">
        <div className="flex-1 min-w-[240px]">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Filtrar por coletor, email ou usuário remoto..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 bg-white dark:bg-slate-900 border-border"
            />
          </div>
        </div>

        <div className="w-[200px]">
          <Select value={branchFilter} onValueChange={setBranchFilter}>
            <SelectTrigger className="bg-white dark:bg-slate-900 border-border">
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
            <SelectTrigger className="bg-white dark:bg-slate-900 border-border">
              <SelectValue placeholder="Avaria" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Avaria: Todas</SelectItem>
              <SelectItem value="YES">Com Avaria</SelectItem>
              <SelectItem value="NO">Sem Avaria</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {(search || branchFilter !== "ALL" || defectiveFilter !== "ALL") && (
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => {
              setSearch("");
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
                <TableHead>Coletor</TableHead>
                <TableHead>Filial</TableHead>
                <TableHead>Usuário Remoto</TableHead>
                <TableHead>Email</TableHead>
                <TableHead className="text-center">Avaria?</TableHead>
                <TableHead className="text-right">Ações</TableHead>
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
                  <TableRow key={collector.id}>
                    <TableCell className="font-medium">{collector.name}</TableCell>
                    <TableCell>{collector.branch?.name || "-"}</TableCell>
                    <TableCell>{collector.remoteUser || "-"}</TableCell>
                    <TableCell>
                      {collector.email ? (
                        <div className="flex items-center gap-2">
                          <span>{collector.email}</span>
                          {collector.emailPassword && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 text-muted-foreground hover:text-foreground"
                              onClick={() => copyToClipboard(collector.emailPassword, collector.id)}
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
                    <TableCell className="text-center">
                      {collector.isDefective ? (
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
                          <DropdownMenuItem onClick={() => openModal(collector)} className="cursor-pointer">
                            <Edit className="w-4 h-4 mr-2" /> Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            onClick={() => {
                              setItemToDelete(collector.id);
                              setReturnWithDefect(collector.isDefective || false);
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
    </div>
  );
}
