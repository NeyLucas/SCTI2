import React, { useState, useEffect } from 'react';
import { Package, MoreHorizontal, Plus, Search, Edit, Trash, Tags } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function Inventory() {
  const [items, setItems] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  
  const [formData, setFormData] = useState({
    id: "",
    name: "",
    description: "",
    qtyAvailable: 0,
    qtyInUse: 0,
    qtyDefective: 0,
    categoryId: ""
  });
  
  const [categoryName, setCategoryName] = useState("");
  const [editingCategoryId, setEditingCategoryId] = useState("");

  useEffect(() => {
    fetchItems();
    fetchCategories();
  }, []);

  const fetchItems = async () => {
    try {
      const res = await fetch('http://localhost:3000/api/inventory/items');
      if (res.ok) setItems(await res.json());
    } catch (e) {
      console.error(e);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await fetch('http://localhost:3000/api/inventory/categories');
      if (res.ok) setCategories(await res.json());
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveItem = async () => {
    if (!formData.name || !formData.categoryId) {
      toast.error("Nome e Categoria são obrigatórios!");
      return;
    }
    
    const method = formData.id ? "PUT" : "POST";
    const url = formData.id ? `http://localhost:3000/api/inventory/items/${formData.id}` : `http://localhost:3000/api/inventory/items`;

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      if (res.ok) {
        toast.success(formData.id ? "Item atualizado!" : "Item criado!");
        setIsItemModalOpen(false);
        fetchItems();
      }
    } catch (e) {
      toast.error("Erro ao salvar item.");
    }
  };

  const handleDeleteItem = async (id: string) => {
    if (!confirm("Tem certeza que deseja excluir?")) return;
    try {
      const res = await fetch(`http://localhost:3000/api/inventory/items/${id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success("Excluído com sucesso!");
        fetchItems();
      }
    } catch (e) {
      toast.error("Erro ao excluir item.");
    }
  };

  const handleSaveCategory = async () => {
    if (!categoryName) return toast.error("Nome da categoria é obrigatório");
    const method = editingCategoryId ? "PUT" : "POST";
    const url = editingCategoryId ? `http://localhost:3000/api/inventory/categories/${editingCategoryId}` : `http://localhost:3000/api/inventory/categories`;

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: categoryName })
      });
      if (res.ok) {
        toast.success(editingCategoryId ? "Categoria atualizada!" : "Categoria criada!");
        setCategoryName("");
        setEditingCategoryId("");
        fetchCategories();
      }
    } catch (e) {
      toast.error("Erro ao salvar categoria.");
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (!confirm("Tem certeza que deseja excluir esta categoria?")) return;
    try {
      const res = await fetch(`http://localhost:3000/api/inventory/categories/${id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success("Excluída com sucesso!");
        fetchCategories();
      }
    } catch (e) {
      toast.error("Erro ao excluir categoria.");
    }
  };

  const openItemModal = (item?: any) => {
    if (item) {
      setFormData(item);
    } else {
      setFormData({
        id: "",
        name: "",
        description: "",
        qtyAvailable: 0,
        qtyInUse: 0,
        qtyDefective: 0,
        categoryId: ""
      });
    }
    setIsItemModalOpen(true);
  };

  const filteredItems = items.filter(i => 
    i.name.toLowerCase().includes(search.toLowerCase()) || 
    (i.category?.name || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Package className="w-8 h-8 text-primary" />
            Inventário
          </h1>
          <p className="text-muted-foreground mt-1">
            Gerenciamento do patrimônio e equipamentos da TI.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setIsCategoryModalOpen(true)}>
            <Tags className="w-4 h-4 mr-2" />
            Categorias
          </Button>
          <Button onClick={() => openItemModal()}>
            <Plus className="w-4 h-4 mr-2" />
            Novo Item
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <CardTitle>Listagem de Inventário</CardTitle>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Buscar por nome ou categoria..." 
                className="pl-9 bg-muted/50 w-full"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead className="text-center">Total</TableHead>
                <TableHead className="text-center">Disponível</TableHead>
                <TableHead className="text-center">Em Uso</TableHead>
                <TableHead className="text-center">Avaria</TableHead>
                <TableHead className="w-1/4">Descrição</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredItems.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    Nenhum item encontrado.
                  </TableCell>
                </TableRow>
              ) : (
                filteredItems.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.name}</TableCell>
                    <TableCell>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium border bg-transparent">
                        {item.category?.name || "Sem Categoria"}
                      </span>
                    </TableCell>
                    <TableCell className="text-center font-bold">{item.qtyTotal}</TableCell>
                    <TableCell className="text-center text-green-600 font-semibold">{item.qtyAvailable}</TableCell>
                    <TableCell className="text-center text-blue-600 font-semibold">{item.qtyInUse}</TableCell>
                    <TableCell className="text-center text-red-600 font-semibold">{item.qtyDefective}</TableCell>
                    <TableCell>
                      <div className="max-w-[200px] truncate text-muted-foreground cursor-pointer" title={item.description} onClick={() => {
                        if (item.description) {
                          alert(item.description);
                        }
                      }}>
                        {item.description || "-"}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openItemModal(item)} className="cursor-pointer">
                            <Edit className="w-4 h-4 mr-2" /> Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleDeleteItem(item.id)} className="cursor-pointer text-destructive focus:bg-destructive/10">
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

      {/* Modal Item */}
      <Dialog open={isItemModalOpen} onOpenChange={setIsItemModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{formData.id ? "Editar Item" : "Novo Item de Inventário"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Nome do Item</Label>
              <Input value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="Ex: Notebook Dell" />
            </div>
            
            <div className="grid gap-2">
              <Label>Categoria</Label>
              <Select value={formData.categoryId} onValueChange={v => setFormData({...formData, categoryId: v})}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  {categories.map(c => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="grid gap-2">
                <Label>Disponível</Label>
                <Input type="number" value={formData.qtyAvailable} onChange={e => setFormData({...formData, qtyAvailable: parseInt(e.target.value) || 0})} />
              </div>
              <div className="grid gap-2">
                <Label>Em Uso</Label>
                <Input type="number" value={formData.qtyInUse} onChange={e => setFormData({...formData, qtyInUse: parseInt(e.target.value) || 0})} />
              </div>
              <div className="grid gap-2">
                <Label>Com Avaria</Label>
                <Input type="number" value={formData.qtyDefective} onChange={e => setFormData({...formData, qtyDefective: parseInt(e.target.value) || 0})} />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              A quantidade <b>Total</b> será calculada automaticamente: (Disponível + Em Uso + Avaria).
            </p>

            <div className="grid gap-2 col-span-full">
              <Label>Descrição</Label>
              <Input value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} placeholder="Opcional..." />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsItemModalOpen(false)}>Cancelar</Button>
            <Button onClick={handleSaveItem}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Categorias */}
      <Dialog open={isCategoryModalOpen} onOpenChange={setIsCategoryModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Gerenciar Categorias de Inventário</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex gap-2">
              <Input 
                placeholder="Nome da Categoria" 
                value={categoryName} 
                onChange={e => setCategoryName(e.target.value)} 
              />
              <Button onClick={handleSaveCategory}>
                {editingCategoryId ? "Atualizar" : "Adicionar"}
              </Button>
              {editingCategoryId && (
                <Button variant="ghost" onClick={() => { setEditingCategoryId(""); setCategoryName(""); }}>
                  Cancelar
                </Button>
              )}
            </div>
            
            <div className="border rounded-md max-h-64 overflow-y-auto">
              <Table>
                <TableBody>
                  {categories.map(c => (
                    <TableRow key={c.id}>
                      <TableCell>{c.name}</TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => { setEditingCategoryId(c.id); setCategoryName(c.name); }} className="cursor-pointer">
                              <Edit className="w-4 h-4 mr-2" /> Editar
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleDeleteCategory(c.id)} className="cursor-pointer text-destructive focus:bg-destructive/10">
                              <Trash className="w-4 h-4 mr-2" /> Excluir
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        </DialogContent>
      </Dialog>

    </div>
  );
}
