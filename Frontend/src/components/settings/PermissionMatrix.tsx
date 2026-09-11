import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Save, ShieldAlert, Loader2, Users, LayoutList, Package, Wifi, KeyRound, Smartphone, BookOpen, Link, Wrench, FolderSync, Settings, Laptop, ScanLine, Building2, Flag, Activity, LayoutGrid, ChevronDown, ChevronRight } from "lucide-react";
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
      { id: "users", label: "Usuários & Equipe", icon: Users, actions: ["view", "create", "edit", "delete"] },
      { id: "tasks", label: "Tarefas & Demandas", icon: LayoutList, actions: ["create", "edit", "delete"] },
    ]
  },
  {
    id: "inventario",
    label: "Inventário & Equipamentos",
    modules: [
      { id: "inventory", label: "Inventário Geral", icon: Package, actions: ["view", "create", "edit", "delete"] },
      { id: "devices", label: "Celulares e Tablets", icon: Smartphone, actions: ["view", "create", "edit", "delete"] },
      { id: "collectors", label: "Coletores", icon: ScanLine, actions: ["view", "create", "edit", "delete"] },
      { id: "notebooks", label: "Computadores", icon: Laptop, actions: ["view", "create", "edit", "delete"] },
    ]
  },
  {
    id: "redes_acessos",
    label: "Redes & Acessos",
    modules: [
      { id: "network", label: "Redes & IPs", icon: Wifi, actions: ["view", "create", "edit", "delete"] },
      { id: "passwords", label: "Senhas", icon: KeyRound, actions: ["view", "create", "edit", "delete"] },
      { id: "wifis", label: "Wi-Fis", icon: Wifi, actions: ["view", "create", "edit", "delete"] },
    ]
  },
  {
    id: "biblioteca",
    label: "Biblioteca & Docs",
    modules: [
      { id: "knowledge", label: "Base de Conhecimento", icon: BookOpen, actions: ["view", "create", "edit", "delete"] },
      { id: "links", label: "Links Úteis", icon: Link, actions: ["view", "create", "edit", "delete"] },
      { id: "tools", label: "Ferramentas", icon: Wrench, actions: ["view", "create", "edit", "delete"] },
      { id: "files", label: "Arquivos & Docs", icon: FolderSync, actions: ["view", "create", "edit", "delete"] },
    ]
  },
  {
    id: "configuracoes",
    label: "Configurações",
    modules: [
      { id: "settings_identity", label: "Identidade", icon: Settings, actions: ["view", "edit"] },
      { id: "settings_policies", label: "Políticas", icon: ShieldAlert, actions: ["view", "edit"] },
      { id: "inventory_integration", label: "Integração (Inventário)", icon: FolderSync, actions: ["view", "edit"] },
      { id: "settings", label: "Controle de Acessos", icon: ShieldAlert, actions: ["view", "edit"] },
      {
        id: "base_registers",
        label: "Cadastros Base",
        icon: LayoutGrid,
        actions: ["view"],
        subModules: [
          { id: "branches", label: "Filiais", icon: Building2, actions: ["view", "create", "edit", "delete"], colorClass: "text-red-500", bgClass: "bg-red-500/10" },
          { id: "base_categories", label: "Categorias", icon: Package, actions: ["view", "create", "edit", "delete"], colorClass: "text-green-500", bgClass: "bg-green-500/10" },
          { id: "priority_management", label: "Gestão de Prioridades", icon: Flag, actions: ["view", "create", "edit", "delete"], colorClass: "text-blue-500", bgClass: "bg-blue-500/10" },
        ]
      },
      { id: "settings_diagnostic", label: "Diagnóstico", icon: Activity, actions: ["view"] },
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
  const [expandedParents, setExpandedParents] = useState<Record<string, boolean>>({});

  const { isLoading } = useQuery({
    queryKey: ['settings', 'RBAC_MATRIX'],
    queryFn: async () => {
      const response = await api.get('/settings?keys=RBAC_MATRIX');
      const setting = response.data.find((s: any) => s.key === 'RBAC_MATRIX');
      let matrix: any = {};
      try {
        matrix = setting && setting.value ? JSON.parse(setting.value) : {};
      } catch (e) {
        matrix = {};
      }

      // Aplica permissões padrão para filhos
      ROLES.forEach(role => {
        if (!matrix[role.id]) matrix[role.id] = {};
        MODULE_GROUPS.forEach(group => {
          group.modules.forEach(mod => {
            if ((mod as any).subModules) {
              (mod as any).subModules.forEach((subMod: any) => {
                if (!matrix[role.id][subMod.id]) {
                  matrix[role.id][subMod.id] = ["view"];
                }
              });
            }
          });
        });
      });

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

        // Se for um módulo pai, remove as permissões de todos os submódulos
        let targetModuleDef: any = null;
        for (const group of MODULE_GROUPS) {
          for (const mod of group.modules) {
            if (mod.id === module) {
              targetModuleDef = mod;
              break;
            }
          }
          if (targetModuleDef) break;
        }

        if (targetModuleDef && targetModuleDef.subModules) {
          targetModuleDef.subModules.forEach((subMod: any) => {
            const currentSubActions = newMatrix[selectedRole][subMod.id] || [];
            if (currentSubActions.includes("view")) {
              newMatrix[selectedRole][subMod.id] = ["view"];
            } else {
              newMatrix[selectedRole][subMod.id] = [];
            }
          });
        }
      }

      newMatrix[selectedRole][module] = currentActions;
      return newMatrix;
    });
  };

  const handleToggleAll = (module: string, allowedActions: string[]) => {
    setLocalMatrix((prev: any) => {
      const newMatrix = JSON.parse(JSON.stringify(prev));
      if (!newMatrix[selectedRole]) newMatrix[selectedRole] = {};

      const current = newMatrix[selectedRole][module] || [];
      if (current.length === allowedActions.length) {
        newMatrix[selectedRole][module] = []; // Desmarca todos
      } else {
        newMatrix[selectedRole][module] = [...allowedActions]; // Marca todos permitidos
      }
      return newMatrix;
    });
  };

  const handleSave = () => {
    saveMutation.mutate(localMatrix);
  };

  const toggleExpand = (modId: string) => {
    setExpandedParents(prev => ({
      ...prev,
      [modId]: !prev[modId]
    }));
  };

  const renderModuleCard = (mod: any, isSubModule = false) => {
    const currentPermissions = localMatrix?.[selectedRole]?.[mod.id] || [];
    const Icon = mod.icon;
    const hasView = currentPermissions.includes("view");
    const hasSubModules = mod.subModules && mod.subModules.length > 0;

    // Auto-expand se tiver permissão de View
    const isExpanded = expandedParents[mod.id] !== false && hasView;

    return (
      <div key={mod.id} className={`${isSubModule ? 'mt-4 ml-6 pl-4 border-l-2 border-primary/20 relative' : ''}`}>
        {isSubModule && (
          <div className="absolute -left-[2px] top-6 w-4 h-[2px] bg-primary/20" />
        )}
        <Card className={`overflow-hidden ${isSubModule ? 'shadow-sm border-muted/60' : ''}`}>
          <CardHeader className={`pb-3 py-3 px-4 border-b ${isSubModule ? 'bg-muted/10' : 'bg-muted/30'}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className={`p-1.5 rounded-md ${mod.bgClass || 'bg-primary/10'} ${mod.colorClass || 'text-primary'}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <CardTitle className="text-base flex items-center gap-2">
                  {mod.label}
                  {hasSubModules && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="w-6 h-6 ml-1"
                      onClick={() => toggleExpand(mod.id)}
                      disabled={!hasView}
                    >
                      {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </Button>
                  )}
                </CardTitle>
              </div>
              {mod.actions.length > 1 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-[11px]"
                  onClick={() => handleToggleAll(mod.id, mod.actions)}
                >
                  {currentPermissions.length === mod.actions.length ? "Desmarcar Todos" : "Marcar Todos"}
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-4 grid grid-cols-2 gap-y-4 gap-x-2">
            {ACTIONS.map((action) => {
              if (!mod.actions.includes(action.id)) {
                return <div key={action.id} className="hidden" />;
              }

              const isChecked = currentPermissions.includes(action.id);
              const requiresView = mod.actions.includes("view");
              const hasView = currentPermissions.includes("view");
              const isDisabled = action.id !== "view" && requiresView && !hasView;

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

        {hasSubModules && isExpanded && (
          <div className="flex flex-col gap-0 animate-in fade-in slide-in-from-top-2 duration-300">
            {mod.subModules.map((subMod: any) => renderModuleCard(subMod, true))}
          </div>
        )}
      </div>
    );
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
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                  {g.modules.map(mod => renderModuleCard(mod))}
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </div>
      </Tabs>
    </div>
  );
}
