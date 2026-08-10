import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus, Trash, Edit, Network, Building2, Package, KeyRound } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function BaseRegisters() {
  const [activeTab, setActiveTab] = useState("branches");

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="md:col-span-1">
        <Card className="h-full bg-card">
          <CardHeader>
            <CardTitle className="text-lg">Tabelas</CardTitle>
            <CardDescription>
              Selecione o cadastro para gerenciar.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="flex flex-col space-y-1 p-2">
              <Button 
                variant={activeTab === "branches" ? "secondary" : "ghost"} 
                className="justify-start"
                onClick={() => setActiveTab("branches")}
              >
                <Building2 className="w-4 h-4 mr-2" /> Filiais
              </Button>
              <Button 
                variant={activeTab === "passwords" ? "secondary" : "ghost"} 
                className="justify-start"
                onClick={() => setActiveTab("passwords")}
              >
                <KeyRound className="w-4 h-4 mr-2" /> Categorias de Senhas
              </Button>
              <Button 
                variant={activeTab === "ips" ? "secondary" : "ghost"} 
                className="justify-start"
                onClick={() => setActiveTab("ips")}
              >
                <Network className="w-4 h-4 mr-2" /> Tipos de IP
              </Button>
              <Button 
                variant={activeTab === "inventory" ? "secondary" : "ghost"} 
                className="justify-start"
                onClick={() => setActiveTab("inventory")}
              >
                <Package className="w-4 h-4 mr-2" /> Categorias de Inventário
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="md:col-span-3">
        {activeTab === "branches" && <RegisterTable title="Filiais" endpoint="/branches" queryKey="branches" />}
        {activeTab === "passwords" && <RegisterTable title="Categorias de Senhas" endpoint="/password-categories" queryKey="password-categories" />}
        {activeTab === "ips" && <RegisterTable title="Tipos de IP" endpoint="/ip-types" queryKey="ip-types" />}
        {activeTab === "inventory" && <RegisterTable title="Categorias de Inventário" endpoint="/inventory-categories" queryKey="inventory-categories" />}
      </div>
    </div>
  );
}

function RegisterTable({ title, endpoint, queryKey }: { title: string, endpoint: string, queryKey: string }) {
  const queryClient = useQueryClient();
  const [newValue, setNewValue] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [itemToDelete, setItemToDelete] = useState<any>(null);

  const { data: items, isLoading } = useQuery({
    queryKey: [queryKey],
    queryFn: async () => {
      const response = await api.get(endpoint);
      return response.data;
    }
  });

  const createMutation = useMutation({
    mutationFn: async (name: string) => {
      await api.post(endpoint, { name });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [queryKey] });
      setNewValue("");
      toast.success(`${title} criado com sucesso!`);
    },
    onError: () => toast.error("Erro ao criar registro.")
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, name }: { id: string, name: string }) => {
      await api.put(`${endpoint}/${id}`, { name });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [queryKey] });
      setEditingId(null);
      toast.success("Registro atualizado com sucesso!");
    },
    onError: () => toast.error("Erro ao atualizar registro.")
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`${endpoint}/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [queryKey] });
      setItemToDelete(null);
      toast.success("Registro excluído com sucesso!");
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "Erro ao excluir registro.");
      setItemToDelete(null);
    }
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newValue.trim()) return;
    createMutation.mutate(newValue.trim());
  };

  const handleUpdate = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    if (!editValue.trim()) return;
    updateMutation.mutate({ id, name: editValue.trim() });
  };

  return (
    <Card className="h-full bg-card">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>
          Gerencie os registros de {title.toLowerCase()} que serão usados nos formulários do sistema.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleCreate} className="flex gap-2 mb-6">
          <Input 
            placeholder={`Novo nome para ${title.toLowerCase()}`}
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
            disabled={createMutation.isPending}
            className="bg-background"
          />
          <Button type="submit" disabled={createMutation.isPending || !newValue.trim()}>
            <Plus className="w-4 h-4 mr-2" /> Adicionar
          </Button>
        </form>

        <div className="border rounded-md overflow-hidden bg-background">
          <div className="max-h-[400px] overflow-y-auto">
            {isLoading ? (
              <div className="p-8 text-center text-muted-foreground">Carregando...</div>
            ) : items?.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">Nenhum registro encontrado.</div>
            ) : (
              <ul className="divide-y">
                {items?.map((item: any) => (
                  <li key={item.id} className="p-3 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors">
                    {editingId === item.id ? (
                      <form onSubmit={(e) => handleUpdate(e, item.id)} className="flex gap-2 w-full mr-2">
                        <Input 
                          autoFocus
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          className="h-8 text-sm bg-background"
                        />
                        <Button type="submit" size="sm" variant="default" disabled={!editValue.trim() || updateMutation.isPending}>
                          Salvar
                        </Button>
                        <Button type="button" size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                          Cancelar
                        </Button>
                      </form>
                    ) : (
                      <>
                        <span className="font-medium">{item.name}</span>
                        <div className="flex items-center gap-1">
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            onClick={() => {
                              setEditingId(item.id);
                              setEditValue(item.name);
                            }}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                            onClick={() => setItemToDelete(item)}
                          >
                            <Trash className="w-4 h-4" />
                          </Button>
                        </div>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </CardContent>

      <ConfirmDialog
        isOpen={!!itemToDelete}
        onClose={() => setItemToDelete(null)}
        onConfirm={() => deleteMutation.mutate(itemToDelete?.id)}
        title="Excluir Registro"
        description={`Tem certeza que deseja excluir "${itemToDelete?.name}"? Esta ação não poderá ser desfeita.`}
        confirmText="Excluir"
        cancelText="Cancelar"
        variant="destructive"
        isLoading={deleteMutation.isPending}
      />
    </Card>
  );
}
