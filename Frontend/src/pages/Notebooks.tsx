import React, { useState, useEffect } from 'react';
import { Laptop, MoreHorizontal, Plus, Search, Edit, Trash, FileText } from 'lucide-react';
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "sonner";

export function Notebooks() {
  const [notebooks, setNotebooks] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);
  const [notebookCategory, setNotebookCategory] = useState<string>("");

  // Filtros Avançados
  const [search, setSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState("ALL");
  const [defectiveFilter, setDefectiveFilter] = useState("ALL");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [returnWithDefect, setReturnWithDefect] = useState(false);
  const [viewNotes, setViewNotes] = useState<{ name: string; notes: string } | null>(null);

  const [formData, setFormData] = useState({
    id: "",
    name: "",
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
      const res = await fetch('http://localhost:3000/api/notebooks');
      if (res.ok) setNotebooks(await res.json());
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
      const res = await fetch('http://localhost:3000/api/settings?keys=INVENTORY_CATEGORY_NOTEBOOK');
      if (res.ok) {
        const data = await res.json();
        data.forEach((s: any) => {
          if (s.key === 'INVENTORY_CATEGORY_NOTEBOOK') setNotebookCategory(s.value);
        });
      }
    } catch (e) {
      console.error(e);
    }
  };

  const availableInventoryModels = inventoryItems.filter(item => notebookCategory && item.categoryId === notebookCategory);

  const handleSave = async () => {
    if (!formData.name || !formData.userName || !formData.branchId) {
      toast.error("Preencha o modelo, usuário e a filial!");
      return;
    }
    
    const method = formData.id ? "PUT" : "POST";
    const url = formData.id ? `http://localhost:3000/api/notebooks/${formData.id}` : `http://localhost:3000/api/notebooks`;

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      if (res.ok) {
        toast.success(formData.id ? "Notebook atualizado!" : "Notebook adicionado!");
        setIsModalOpen(false);
        fetchNotebooks();
        fetchInventory();
      } else {
        toast.error("Erro ao salvar notebook.");
      }
    } catch (e) {
      toast.error("Erro na comunicação com o servidor.");
    }
  };

  const handleDelete = async () => {
    if (!itemToDelete) return;
    try {
      const res = await fetch(`http://localhost:3000/api/notebooks/${itemToDelete}?returnWithDefect=${returnWithDefect}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success("Excluído com sucesso!");
        fetchNotebooks();
        fetchInventory();
      } else {
        toast.error("Erro ao excluir notebook.");
      }
    } catch (e) {
      toast.error("Erro na comunicação com o servidor.");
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

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Laptop className="w-8 h-8 text-primary" />
            Controle de Notebooks
          </h1>
          <p className="text-muted-foreground mt-1">
            Gerenciamento de notebooks corporativos alocados com colaboradores.
          </p>
        </div>
        <Button onClick={() => openModal()}>
          <Plus className="w-4 h-4 mr-2" />
          Novo Notebook
        </Button>
      </div>

      {/* Barra de Filtros Avançados */}
      <div className="flex flex-wrap items-center gap-3 bg-card p-4 rounded-xl border shadow-sm">
        <div className="flex-1 min-w-[240px]">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Filtrar por usuário, modelo ou observação..."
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
                <TableHead>Modelo</TableHead>
                <TableHead>Filial</TableHead>
                <TableHead>Usuário</TableHead>
                <TableHead>Observações</TableHead>
                <TableHead className="text-center">Avaria?</TableHead>
                <TableHead className="text-right">Ações</TableHead>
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
                  <TableRow key={nb.id}>
                    <TableCell className="font-medium">{nb.name}</TableCell>
                    <TableCell>{nb.branch?.name || "-"}</TableCell>
                    <TableCell>{nb.userName}</TableCell>
                    <TableCell>
                      {nb.notes ? (
                        <div 
                          className="max-w-[220px] truncate text-muted-foreground cursor-pointer hover:text-foreground flex items-center gap-1.5" 
                          title="Clique para ler as observações completas"
                          onClick={() => setViewNotes({ name: `${nb.name} - ${nb.userName}`, notes: nb.notes })}
                        >
                          <FileText className="w-3.5 h-3.5 shrink-0 text-primary" />
                          <span className="truncate">{nb.notes}</span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      {nb.isDefective ? (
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
                          <DropdownMenuItem onClick={() => openModal(nb)} className="cursor-pointer">
                            <Edit className="w-4 h-4 mr-2" /> Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            onClick={() => {
                              setItemToDelete(nb.id);
                              setReturnWithDefect(nb.isDefective || false);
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
            <DialogTitle>{formData.id ? "Editar Notebook" : "Novo Notebook"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            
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
                  placeholder={availableInventoryModels.length === 0 ? "Nenhum notebook no inventário. Digite ex: Dell Latitude 3420" : "Digite o modelo..."} 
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
                Este notebook apresenta avaria / está em manutenção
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
    </div>
  );
}
