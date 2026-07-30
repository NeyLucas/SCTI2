import React, { useState, useEffect } from 'react';
import { Smartphone, MoreHorizontal, Plus, Search, Edit, Trash, Copy, Check, Info } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";

export function Mobiles() {
  const [mobiles, setMobiles] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  
  const [isModalOpen, setIsModalOpen] = useState(false);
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

  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    fetchMobiles();
    fetchBranches();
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
      const res = await fetch('http://localhost:3000/api/admin/branches', {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) setBranches(await res.json());
    } catch (e) {
      console.error(e);
    }
  };

  const handleSave = async () => {
    if (!formData.name || !formData.type || !formData.branchId || !formData.userName || !formData.email || !formData.emailPassword) {
      toast.error("Preencha todos os campos obrigatórios!");
      return;
    }
    
    const method = formData.id ? "PUT" : "POST";
    const url = formData.id ? `http://localhost:3000/api/mobiles/${formData.id}` : `http://localhost:3000/api/mobiles`;

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      if (res.ok) {
        toast.success(formData.id ? "Aparelho atualizado!" : "Aparelho adicionado!");
        setIsModalOpen(false);
        fetchMobiles();
      }
    } catch (e) {
      toast.error("Erro ao salvar aparelho.");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Tem certeza que deseja excluir?")) return;
    try {
      const res = await fetch(`http://localhost:3000/api/mobiles/${id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success("Excluído com sucesso!");
        fetchMobiles();
      }
    } catch (e) {
      toast.error("Erro ao excluir aparelho.");
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success("Copiado!");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const openModal = (mobile?: any) => {
    if (mobile) {
      setFormData({
        ...mobile,
        emailPassword: mobile.emailPassword || ""
      });
    } else {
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

  const filtered = mobiles.filter(m => 
    m.name.toLowerCase().includes(search.toLowerCase()) || 
    (m.userName || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Smartphone className="w-8 h-8 text-primary" />
            Controle de Celulares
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

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <CardTitle>Listagem de Celulares e Tablets</CardTitle>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Buscar por aparelho ou usuário..." 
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
                      Nenhum aparelho encontrado.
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
                      <TableCell>{mobile.branch?.name}</TableCell>
                      <TableCell>{mobile.userName} {mobile.rca ? `(${mobile.rca})` : ""}</TableCell>
                      <TableCell>{mobile.number || "-"}</TableCell>
                      <TableCell>
                        {mobile.email ? (
                          <div className="flex items-center gap-2">
                            {mobile.email}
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
                            <DropdownMenuItem onClick={() => handleDelete(mobile.id)} className="cursor-pointer text-destructive focus:bg-destructive/10">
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

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{formData.id ? "Editar Aparelho" : "Novo Aparelho"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Nome do Aparelho</Label>
              <Input value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="Ex: Moto G20" />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Tipo</Label>
                <Select value={formData.type} onValueChange={v => setFormData({...formData, type: v})}>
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
              <Input type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
            </div>

            <div className="grid gap-2">
              <Label>Senha do Email</Label>
              <Input type="text" value={formData.emailPassword} onChange={e => setFormData({...formData, emailPassword: e.target.value})} />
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
    </div>
  );
}
