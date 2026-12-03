import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { atomicCache } from "@/lib/cacheUtils";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus, Trash, Edit, Network, Building2, Package, Flag, Link, Folder, Wrench, BookOpen, ArrowLeft, LayoutGrid, FileSignature, Briefcase } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { usePermissions } from "@/hooks/usePermissions";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import { cn } from "@/lib/utils";

export function BaseRegisters() {
  const [activeTab, setActiveTab] = useState<string | null>(null);
  const { canView: canViewCategories, canCreate: canCreateCategories, canEdit: canEditCategories, canDelete: canDeleteCategories } = usePermissions("base_categories");
  const { canView: canViewDepartments, canCreate: canCreateDepartments, canEdit: canEditDepartments, canDelete: canDeleteDepartments } = usePermissions("departments");
  const { canView: canViewBranches, canCreate: canCreateBranches, canEdit: canEditBranches, canDelete: canDeleteBranches } = usePermissions("branches");
  const { canView: canViewPriority, canCreate: canCreatePriority, canEdit: canEditPriority, canDelete: canDeletePriority } = usePermissions("priority_management");

  useEffect(() => {
    if (activeTab === "departments" && !canViewDepartments) setActiveTab(null);
    if (activeTab === "branches" && !canViewBranches) setActiveTab(null);
    if (
      [
        "ips",
        "link-categories",
        "file-categories",
        "tool-categories",
        "knowledge-categories",
        "inventory",
        "contract-categories",
      ].includes(activeTab || "") &&
      !canViewCategories
    ) {
      setActiveTab(null);
    }
    if (
      ["task-priorities", "notice-priorities"].includes(activeTab || "") &&
      !canViewPriority
    ) {
      setActiveTab(null);
    }
  }, [canViewDepartments, canViewBranches, canViewCategories, canViewPriority, activeTab]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className={cn("md:col-span-1", activeTab ? "hidden md:block" : "block")}>
        <Card className="bg-card">
          <CardHeader>
            <CardTitle className="text-lg">Tabelas</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="flex flex-col space-y-1 p-2">
              {canViewDepartments && (
                <Button 
                  variant={activeTab === "departments" ? "secondary" : "ghost"} 
                  className="justify-start whitespace-normal h-auto py-2 text-left"
                  onClick={() => setActiveTab("departments")}
                >
                  <Briefcase className="w-4 h-4 mr-2 shrink-0" /> Setores
                </Button>
              )}
              {canViewBranches && (
                <Button 
                  variant={activeTab === "branches" ? "secondary" : "ghost"} 
                  className="justify-start whitespace-normal h-auto py-2 text-left"
                  onClick={() => setActiveTab("branches")}
                >
                  <Building2 className="w-4 h-4 mr-2 shrink-0" /> Filiais
                </Button>
              )}
              {canViewCategories && (
                <>
                  <Button 
                    variant={activeTab === "ips" ? "secondary" : "ghost"} 
                    className="justify-start whitespace-normal h-auto py-2 text-left"
                    onClick={() => setActiveTab("ips")}
                  >
                    <Network className="w-4 h-4 mr-2 shrink-0" /> Tipos de IP
                  </Button>

                  <Button 
                    variant={activeTab === "link-categories" ? "secondary" : "ghost"} 
                    className="justify-start whitespace-normal h-auto py-2 text-left"
                    onClick={() => setActiveTab("link-categories")}
                  >
                    <Link className="w-4 h-4 mr-2 shrink-0" /> Categorias de Links
                  </Button>
                  <Button 
                    variant={activeTab === "file-categories" ? "secondary" : "ghost"} 
                    className="justify-start whitespace-normal h-auto py-2 text-left"
                    onClick={() => setActiveTab("file-categories")}
                  >
                    <Folder className="w-4 h-4 mr-2 shrink-0" /> Categorias de Arquivos
                  </Button>
                  <Button 
                    variant={activeTab === "tool-categories" ? "secondary" : "ghost"} 
                    className="justify-start whitespace-normal h-auto py-2 text-left"
                    onClick={() => setActiveTab("tool-categories")}
                  >
                    <Wrench className="w-4 h-4 mr-2 shrink-0" /> Categorias de Utilitários
                  </Button>
                  <Button 
                    variant={activeTab === "knowledge-categories" ? "secondary" : "ghost"} 
                    className="justify-start whitespace-normal h-auto py-2 text-left"
                    onClick={() => setActiveTab("knowledge-categories")}
                  >
                    <BookOpen className="w-4 h-4 mr-2 shrink-0" /> Categorias de Base de Conhecimento
                  </Button>
                  <Button 
                    variant={activeTab === "inventory" ? "secondary" : "ghost"} 
                    className="justify-start whitespace-normal h-auto py-2 text-left"
                    onClick={() => setActiveTab("inventory")}
                  >
                    <Package className="w-4 h-4 mr-2 shrink-0" /> Categorias de Inventário
                  </Button>
                  <Button 
                    variant={activeTab === "contract-categories" ? "secondary" : "ghost"} 
                    className="justify-start whitespace-normal h-auto py-2 text-left"
                    onClick={() => setActiveTab("contract-categories")}
                  >
                    <FileSignature className="w-4 h-4 mr-2 shrink-0" /> Categorias de Contratos
                  </Button>
                </>
              )}
              {canViewPriority && (
                <>
                  <Button 
                    variant={activeTab === "task-priorities" ? "secondary" : "ghost"} 
                    className="justify-start whitespace-normal h-auto py-2 text-left"
                    onClick={() => setActiveTab("task-priorities")}
                  >
                    <Flag className="w-4 h-4 mr-2 shrink-0" /> Prioridades (Tarefas)
                  </Button>
                  <Button 
                    variant={activeTab === "notice-priorities" ? "secondary" : "ghost"} 
                    className="justify-start whitespace-normal h-auto py-2 text-left"
                    onClick={() => setActiveTab("notice-priorities")}
                  >
                    <Flag className="w-4 h-4 mr-2 shrink-0" /> Prioridades (Avisos)
                  </Button>
                </>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className={cn("md:col-span-2", !activeTab ? "hidden md:block" : "block")}>
        {!activeTab ? (
          <div className="hidden md:flex flex-col items-center justify-center h-[400px] text-muted-foreground border rounded-xl border-dashed">
            <LayoutGrid className="w-12 h-12 mb-4 opacity-20" />
            <p>Selecione um cadastro ao lado para gerenciar.</p>
          </div>
        ) : (
          <>
            {activeTab === "departments" && canViewDepartments && <RegisterTable title="Setores" endpoint="/departments" queryKey="departments" canCreate={canCreateDepartments} canEdit={canEditDepartments} canDelete={canDeleteDepartments} onBack={() => setActiveTab(null)} />}
            {activeTab === "branches" && canViewBranches && <RegisterTable title="Filiais" endpoint="/branches" queryKey="branches" canCreate={canCreateBranches} canEdit={canEditBranches} canDelete={canDeleteBranches} onBack={() => setActiveTab(null)} />}
            {activeTab === "ips" && canViewCategories && <RegisterTable title="Tipos de IP" endpoint="/ip-types" queryKey="ip-types" canCreate={canCreateCategories} canEdit={canEditCategories} canDelete={canDeleteCategories} onBack={() => setActiveTab(null)} />}
            {activeTab === "inventory" && canViewCategories && <RegisterTable title="Categorias de Inventário" endpoint="/inventory-categories" queryKey="inventory-categories" canCreate={canCreateCategories} canEdit={canEditCategories} canDelete={canDeleteCategories} onBack={() => setActiveTab(null)} />}
            
            {activeTab === "link-categories" && canViewCategories && <RegisterTable title="Categorias de Links" endpoint="/link-categories" queryKey="link-categories" canCreate={canCreateCategories} canEdit={canEditCategories} canDelete={canDeleteCategories} onBack={() => setActiveTab(null)} />}
            {activeTab === "file-categories" && canViewCategories && <RegisterTable title="Categorias de Arquivos" endpoint="/file-categories" queryKey="file-categories" canCreate={canCreateCategories} canEdit={canEditCategories} canDelete={canDeleteCategories} onBack={() => setActiveTab(null)} />}
            {activeTab === "tool-categories" && canViewCategories && <RegisterTable title="Categorias de Utilitários" endpoint="/tool-categories" queryKey="tool-categories" canCreate={canCreateCategories} canEdit={canEditCategories} canDelete={canDeleteCategories} onBack={() => setActiveTab(null)} />}
            {activeTab === "knowledge-categories" && canViewCategories && <RegisterTable title="Categorias da Base de Conhecimento" endpoint="/knowledge-categories" queryKey="knowledge-categories" canCreate={canCreateCategories} canEdit={canEditCategories} canDelete={canDeleteCategories} onBack={() => setActiveTab(null)} />}
            {activeTab === "contract-categories" && canViewCategories && <RegisterTable title="Categorias de Contratos" endpoint="/contract-categories" queryKey="contract-categories" canCreate={canCreateCategories} canEdit={canEditCategories} canDelete={canDeleteCategories} onBack={() => setActiveTab(null)} />}
            
            {activeTab === "task-priorities" && canViewPriority && <PriorityTable title="Prioridades (Tarefas)" endpoint="/task-priorities" queryKey="taskPriorities" canCreate={canCreatePriority} canEdit={canEditPriority} canDelete={canDeletePriority} onBack={() => setActiveTab(null)} />}
            {activeTab === "notice-priorities" && canViewPriority && <PriorityTable title="Prioridades (Avisos)" endpoint="/notice-priorities" queryKey="noticePriorities" canCreate={canCreatePriority} canEdit={canEditPriority} canDelete={canDeletePriority} onBack={() => setActiveTab(null)} />}
          </>
        )}
      </div>
    </div>
  );
}

function PriorityTable({ title, endpoint, queryKey, canCreate, canEdit, canDelete, onBack }: { title: string, endpoint: string, queryKey: string, canCreate: boolean, canEdit: boolean, canDelete: boolean, onBack?: () => void }) {
  const queryClient = useQueryClient();
  const [newValue, setNewValue] = useState("");
  const [newColor, setNewColor] = useState("#64748b");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [editColor, setEditColor] = useState("");
  const [itemToDelete, setItemToDelete] = useState<any>(null);

  const { data: items, isLoading } = useQuery({
    queryKey: [queryKey],
    queryFn: async () => {
      const response = await api.get(endpoint);
      return response.data;
    }
  });

  const createMutation = useMutation({
    mutationFn: async (data: { name: string, color: string }) => {
      const res = await api.post(endpoint, data);
      return res.data;
    },
    onSuccess: (newItem) => {
      if (newItem) {
        atomicCache.addItem(queryClient, [queryKey], newItem);
      } else {
        queryClient.invalidateQueries({ queryKey: [queryKey] });
      }
      setNewValue("");
      setNewColor("#64748b");
      toast.success(`${title} criado com sucesso!`);
    },
    onError: (error: any) => toast.error(error.response?.data?.error || "Erro ao criar registro.")
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, name, color }: { id: string, name: string, color: string }) => {
      const res = await api.put(`${endpoint}/${id}`, { name, color });
      return res.data || { id, name, color };
    },
    onSuccess: (updatedItem) => {
      atomicCache.updateItem(queryClient, [queryKey], updatedItem);
      setEditingId(null);
      toast.success("Registro atualizado com sucesso!");
    },
    onError: (error: any) => toast.error(error.response?.data?.error || "Erro ao atualizar registro.")
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`${endpoint}/${id}`);
      return id;
    },
    onSuccess: (deletedId) => {
      atomicCache.removeItem(queryClient, [queryKey], deletedId);
      setItemToDelete(null);
      toast.success("Registro excluído com sucesso!");
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "Erro ao excluir registro.");
      setItemToDelete(null);
    }
  });

  const createAction = useAsyncAction(async (data: { name: string; color: string }) => {
    try {
      await createMutation.mutateAsync(data);
    } catch {
      // Erro já tratado no onError da mutation
    }
  });

  const updateAction = useAsyncAction(async (data: { id: string; name: string; color: string }) => {
    try {
      await updateMutation.mutateAsync(data);
    } catch {
      // Erro já tratado no onError da mutation
    }
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newValue.trim()) return;
    createAction.execute({ name: newValue.trim(), color: newColor });
  };

  const handleUpdate = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    if (!editValue.trim()) return;
    updateAction.execute({ id, name: editValue.trim(), color: editColor });
  };

  return (
    <Card className="h-full bg-card">
      <CardHeader>
        <div className="flex items-center gap-2">
          {onBack && (
            <Button variant="ghost" size="icon" onClick={onBack} className="md:hidden w-8 h-8 shrink-0 -ml-2">
              <ArrowLeft className="w-4 h-4" />
            </Button>
          )}
          <div>
            <CardTitle>{title}</CardTitle>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {canCreate && (
          <form onSubmit={handleCreate} className="flex gap-2 mb-6">
            <Input 
              placeholder={`Novo nome`}
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              disabled={createAction.isLoading || createMutation.isPending}
              className="bg-background flex-1"
            />
            <Input 
              type="color"
              value={newColor}
              onChange={(e) => setNewColor(e.target.value)}
              disabled={createAction.isLoading || createMutation.isPending}
              className="w-14 h-10 p-1 cursor-pointer bg-background"
              title="Cor da etiqueta"
            />
            <Button
              type="submit"
              disabled={!newValue.trim()}
              loading={createAction.isLoading || createMutation.isPending}
              loadingText="Adicionando..."
            >
              <Plus className="w-4 h-4 mr-2" /> Adicionar
            </Button>
          </form>
        )}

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
                          className="h-8 text-sm bg-background flex-1"
                        />
                        <Input 
                          type="color"
                          value={editColor}
                          onChange={(e) => setEditColor(e.target.value)}
                          className="w-10 h-8 p-0 border-0 cursor-pointer"
                        />
                        <Button
                          type="submit"
                          size="sm"
                          variant="default"
                          disabled={!editValue.trim()}
                          loading={updateAction.isLoading || updateMutation.isPending}
                          loadingText="Salvando..."
                        >
                          Salvar
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={updateAction.isLoading || updateMutation.isPending}
                          onClick={() => setEditingId(null)}
                        >
                          Cancelar
                        </Button>
                      </form>
                    ) : (
                      <>
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 rounded-full border border-border" style={{ backgroundColor: item.color || '#64748b' }} />
                          <span className="font-medium">{item.name}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          {canEdit && (
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-8 w-8 text-muted-foreground hover:text-foreground"
                              onClick={() => {
                                setEditingId(item.id);
                                setEditValue(item.name);
                                setEditColor(item.color || '#64748b');
                              }}
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                          )}
                          {canDelete && (
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                              onClick={() => setItemToDelete(item)}
                            >
                              <Trash className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <ConfirmDialog 
          open={!!itemToDelete}
          onOpenChange={(open) => !open && setItemToDelete(null)}
          onConfirm={async () => {
            if (itemToDelete) {
              await deleteMutation.mutateAsync(itemToDelete.id);
            }
          }}
          title="Excluir Registro"
          description={`Tem certeza que deseja excluir "${itemToDelete?.name}"? Esta ação não pode ser desfeita.`}
          confirmText="Excluir"
          loadingText="Excluindo..."
          cancelText="Cancelar"
          variant="destructive"
        />
      </CardContent>
    </Card>
  );
}

function RegisterTable({ title, endpoint, queryKey, canCreate, canEdit, canDelete, onBack }: { title: string, endpoint: string, queryKey: string, canCreate: boolean, canEdit: boolean, canDelete: boolean, onBack?: () => void }) {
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
      const res = await api.post(endpoint, { name });
      return res.data;
    },
    onSuccess: (newItem) => {
      if (newItem) {
        atomicCache.addItem(queryClient, [queryKey], newItem);
      } else {
        queryClient.invalidateQueries({ queryKey: [queryKey] });
      }
      setNewValue("");
      toast.success(`${title} criado com sucesso!`);
    },
    onError: (error: any) => toast.error(error.response?.data?.error || "Erro ao criar registro.")
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, name }: { id: string, name: string }) => {
      const res = await api.put(`${endpoint}/${id}`, { name });
      return res.data || { id, name };
    },
    onSuccess: (updatedItem) => {
      atomicCache.updateItem(queryClient, [queryKey], updatedItem);
      setEditingId(null);
      toast.success("Registro atualizado com sucesso!");
    },
    onError: (error: any) => toast.error(error.response?.data?.error || "Erro ao atualizar registro.")
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`${endpoint}/${id}`);
      return id;
    },
    onSuccess: (deletedId) => {
      atomicCache.removeItem(queryClient, [queryKey], deletedId);
      setItemToDelete(null);
      toast.success("Registro excluído com sucesso!");
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "Erro ao excluir registro.");
      setItemToDelete(null);
    }
  });

  const createAction = useAsyncAction(async (name: string) => {
    try {
      await createMutation.mutateAsync(name);
    } catch {
      // Erro já tratado no onError da mutation
    }
  });

  const updateAction = useAsyncAction(async (data: { id: string; name: string }) => {
    try {
      await updateMutation.mutateAsync(data);
    } catch {
      // Erro já tratado no onError da mutation
    }
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newValue.trim()) return;
    createAction.execute(newValue.trim());
  };

  const handleUpdate = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    if (!editValue.trim()) return;
    updateAction.execute({ id, name: editValue.trim() });
  };

  return (
    <Card className="h-full bg-card">
      <CardHeader>
        <div className="flex items-center gap-2">
          {onBack && (
            <Button variant="ghost" size="icon" onClick={onBack} className="md:hidden w-8 h-8 shrink-0 -ml-2">
              <ArrowLeft className="w-4 h-4" />
            </Button>
          )}
          <div>
            <CardTitle>{title}</CardTitle>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {canCreate && (
          <form onSubmit={handleCreate} className="flex gap-2 mb-6">
            <Input 
              placeholder={`Novo nome para ${title.toLowerCase()}`}
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              disabled={createAction.isLoading || createMutation.isPending}
              className="bg-background"
            />
            <Button
              type="submit"
              disabled={!newValue.trim()}
              loading={createAction.isLoading || createMutation.isPending}
              loadingText="Adicionando..."
            >
              <Plus className="w-4 h-4 mr-2" /> Adicionar
            </Button>
          </form>
        )}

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
                        <Button
                          type="submit"
                          size="sm"
                          variant="default"
                          disabled={!editValue.trim()}
                          loading={updateAction.isLoading || updateMutation.isPending}
                          loadingText="Salvando..."
                        >
                          Salvar
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={updateAction.isLoading || updateMutation.isPending}
                          onClick={() => setEditingId(null)}
                        >
                          Cancelar
                        </Button>
                      </form>
                    ) : (
                      <>
                        <span className="font-medium">{item.name}</span>
                        <div className="flex items-center gap-1">
                          {canEdit && (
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
                          )}
                          {canDelete && (
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                              onClick={() => setItemToDelete(item)}
                            >
                              <Trash className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <ConfirmDialog 
          open={!!itemToDelete}
          onOpenChange={(open) => !open && setItemToDelete(null)}
          onConfirm={async () => {
            if (itemToDelete) {
              await deleteMutation.mutateAsync(itemToDelete.id);
            }
          }}
          title="Excluir Registro"
          description={`Tem certeza que deseja excluir "${itemToDelete?.name}"? Esta ação não pode ser desfeita.`}
          confirmText="Excluir"
          loadingText="Excluindo..."
          cancelText="Cancelar"
          variant="destructive"
        />
      </CardContent>
    </Card>
  );
}
