import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Save, ShieldAlert, Loader2, Users, LayoutList, Package, Wifi, KeyRound, Smartphone, BookOpen, Link, Wrench, FolderSync, Settings, Laptop, ScanLine, Building2, Flag } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const ROLES = [
  { id: "SUPERVISOR", label: "Supervisor" },
  { id: "ASSISTENTE", label: "Assistente" },
  { id: "AUXILIAR", label: "Auxiliar" },
  { id: "ESTAGIARIO", label: "Estagiário" },
  { id: "APRENDIZ", label: "Aprendiz" },
];

const MODULE_GROUPS = [
  {
    id: "geral",
    label: "Geral",
    modules: [
      { id: "users", label: "Usuários & Equipe", icon: Users },
      { id: "tasks", label: "Tarefas & Demandas", icon: LayoutList },
      { id: "settings", label: "Configurações", icon: Settings },
      { id: "base_registers", label: "Cadastros Base", icon: Package },
      { id: "branches", label: "Filiais", icon: Building2 },
      { id: "priority_management", label: "Gestão de Prioridades", icon: Flag },
    ]
  },
  {
    id: "inventario",
    label: "Inventário & Equipamentos",
    modules: [
      { id: "inventory", label: "Inventário Geral", icon: Package },
      { id: "devices", label: "Dispositivos Móveis", icon: Smartphone },
      { id: "notebooks", label: "Notebooks", icon: Laptop },
      { id: "collectors", label: "Coletores", icon: ScanLine },
      { id: "inventory_integration", label: "Integração (Inventário)", icon: FolderSync },
    ]
  },
  {
    id: "redes_acessos",
    label: "Redes & Acessos",
    modules: [
      { id: "network", label: "Redes & IPs", icon: Wifi },
      { id: "passwords", label: "Senhas", icon: KeyRound },
      { id: "wifis", label: "Wi-Fis", icon: Wifi },
    ]
  },
  {
    id: "biblioteca",
    label: "Biblioteca & Docs",
    modules: [
      { id: "knowledge", label: "Base de Conhecimento", icon: BookOpen },
      { id: "links", label: "Links Úteis", icon: Link },
      { id: "tools", label: "Ferramentas", icon: Wrench },
      { id: "files", label: "Arquivos & Docs", icon: FolderSync },
    ]
  }
];

const ACTIONS = [
  { id: "view", label: "Visualizar" },
  { id: "create", label: "Criar" },
  { id: "edit", label: "Editar" },
  { id: "delete", label: "Excluir" },
];

export function PermissionMatrix() {
  const queryClient = useQueryClient();
  const [selectedRole, setSelectedRole] = useState("SUPERVISOR");
  const [localMatrix, setLocalMatrix] = useState<any>(null);

  const { isLoading } = useQuery({
    queryKey: ['settings', 'RBAC_MATRIX'],
    queryFn: async () => {
      const response = await api.get('/settings?keys=RBAC_MATRIX');
      const setting = response.data.find((s: any) => s.key === 'RBAC_MATRIX');
      let matrix = {};
      try {
        matrix = setting && setting.value ? JSON.parse(setting.value) : {};
      } catch(e) {
        matrix = {};
      }
      setLocalMatrix(matrix);
      return matrix;
    }
  });

  const saveMutation = useMutation({
    mutationFn: async (newMatrix: any) => {
      await api.post('/settings', {
        settings: [{ key: 'RBAC_MATRIX', value: JSON.stringify(newMatrix) }]
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings', 'RBAC_MATRIX'] });
      toast.success("Permissões salvas com sucesso!");
    },
    onError: () => {
      toast.error("Erro ao salvar permissões.");
    }
  });

  if (isLoading || !localMatrix) {
    return (
      <div className="flex justify-center p-8">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const handleToggle = (module: string, action: string, checked: boolean) => {
    setLocalMatrix((prev: any) => {
      const newMatrix = JSON.parse(JSON.stringify(prev));
      if (!newMatrix[selectedRole]) newMatrix[selectedRole] = {};
      if (!newMatrix[selectedRole][module]) newMatrix[selectedRole][module] = [];
      
      let currentActions = [...newMatrix[selectedRole][module]];
      
      if (checked && !currentActions.includes(action)) {
        currentActions.push(action);
      } else if (!checked) {
        currentActions = currentActions.filter((a: string) => a !== action);
      }
      
      // Regra de negócio: Se tirar a visualização, remove todas as outras permissões
      if (action === "view" && !checked) {
        currentActions = [];
      }
      
      newMatrix[selectedRole][module] = currentActions;
      return newMatrix;
    });
  };

  const handleToggleAll = (module: string) => {
    setLocalMatrix((prev: any) => {
      const newMatrix = JSON.parse(JSON.stringify(prev));
      if (!newMatrix[selectedRole]) newMatrix[selectedRole] = {};
      
      const current = newMatrix[selectedRole][module] || [];
      if (current.length === ACTIONS.length) {
        newMatrix[selectedRole][module] = []; // Desmarca todos
      } else {
        newMatrix[selectedRole][module] = ACTIONS.map(a => a.id); // Marca todos
      }
      return newMatrix;
    });
  };

  const handleSave = () => {
    saveMutation.mutate(localMatrix);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-card p-4 rounded-lg border border-border">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-primary" /> 
            Matriz de Acesso (RBAC)
          </h3>
          <p className="text-sm text-muted-foreground mt-1">
            Selecione o cargo e ative/desative as permissões em cada módulo. Administradores globais sempre têm acesso total.
          </p>
        </div>
        <Button onClick={handleSave} disabled={saveMutation.isPending} className="shrink-0">
          {saveMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
          Salvar Permissões
        </Button>
      </div>

      <Tabs defaultValue="SUPERVISOR" value={selectedRole} onValueChange={setSelectedRole} className="w-full flex flex-col md:flex-row gap-6 items-start">
        <TabsList className="flex flex-col h-auto w-full md:w-48 bg-transparent space-y-1">
          {ROLES.map((role) => (
            <TabsTrigger 
              key={role.id} 
              value={role.id}
              className="w-full justify-start text-left px-4 py-3 transition-all duration-200 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground data-[state=active]:text-primary data-[state=active]:bg-primary/10 data-[state=active]:font-medium border border-transparent data-[state=active]:border-primary/20"
            >
              {role.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <div className="flex-1 w-full min-h-[400px]">
          <Tabs defaultValue="geral" className="w-full">
            <TabsList className="mb-4 flex flex-wrap h-auto bg-muted/50 p-1">
              {MODULE_GROUPS.map(g => (
                 <TabsTrigger key={g.id} value={g.id} className="text-xs sm:text-sm">
                   {g.label}
                 </TabsTrigger>
              ))}
            </TabsList>
            
            {MODULE_GROUPS.map(g => (
              <TabsContent key={g.id} value={g.id}>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {g.modules.map((mod) => {
                    const currentPermissions = localMatrix?.[selectedRole]?.[mod.id] || [];
                    const Icon = mod.icon;

                    return (
                      <Card key={mod.id} className="overflow-hidden">
                        <CardHeader className="bg-muted/30 pb-3 py-3 px-4 border-b">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="p-1.5 bg-primary/10 text-primary rounded-md">
                                <Icon className="w-4 h-4" />
                              </div>
                              <CardTitle className="text-base">{mod.label}</CardTitle>
                            </div>
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="h-7 px-2 text-[11px]" 
                              onClick={() => handleToggleAll(mod.id)}
                            >
                              {currentPermissions.length === ACTIONS.length ? "Desmarcar Todos" : "Marcar Todos"}
                            </Button>
                          </div>
                        </CardHeader>
                        <CardContent className="p-4 grid grid-cols-2 gap-y-4 gap-x-2">
                          {ACTIONS.map((action) => {
                            const isChecked = currentPermissions.includes(action.id);
                            const hasView = currentPermissions.includes("view");
                            const isDisabled = action.id !== "view" && !hasView;

                            return (
                              <div key={action.id} className="flex items-center space-x-2">
                                <Switch 
                                  id={`${selectedRole}-${mod.id}-${action.id}`}
                                  checked={isChecked}
                                  onCheckedChange={(c) => handleToggle(mod.id, action.id, c)}
                                  disabled={isDisabled}
                                />
                                <Label 
                                  htmlFor={`${selectedRole}-${mod.id}-${action.id}`}
                                  className={`text-sm ${isDisabled ? 'text-muted-foreground/50 cursor-not-allowed' : (isChecked ? 'text-foreground cursor-pointer' : 'text-muted-foreground cursor-pointer')}`}
                                >
                                  {action.label}
                                </Label>
                              </div>
                            );
                          })}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </div>
      </Tabs>
    </div>
  );
}
