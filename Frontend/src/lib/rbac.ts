import { api } from "@/lib/api";
import { 
  Users, 
  LayoutList, 
  Package, 
  Wifi, 
  KeyRound, 
  Smartphone, 
  BookOpen, 
  Link, 
  Wrench, 
  FolderSync, 
  Settings, 
  Laptop, 
  ScanLine, 
  Building2, 
  Flag, 
  Activity, 
  LayoutGrid,
  ShieldAlert,
  FileSignature
} from "lucide-react";

export const ROLES = [
  { id: "SUPERVISOR", label: "Supervisor" },
  { id: "ASSISTENTE", label: "Assistente" },
  { id: "AUXILIAR", label: "Auxiliar" },
  { id: "ESTAGIARIO", label: "Estagiário" },
  { id: "APRENDIZ", label: "Aprendiz" },
];

export const ACTIONS = [
  { id: "view", label: "Visualizar" },
  { id: "create", label: "Criar" },
  { id: "edit", label: "Editar" },
  { id: "delete", label: "Excluir" },
];

export const MODULE_GROUPS = [
  {
    id: "geral",
    label: "Geral",
    modules: [
      { id: "users", label: "Usuários & Equipe", icon: Users, actions: ["view", "create", "edit", "delete"] },
      { id: "tasks", label: "Tarefas & Demandas", icon: LayoutList, actions: ["create", "edit", "delete"] },
      { id: "contracts", label: "Contratos de TI", icon: FileSignature, actions: ["view", "create", "edit", "delete"] },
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

export function normalizeMatrix(rawMatrix: any) {
  let matrix: any = {};
  if (rawMatrix && typeof rawMatrix === 'object') {
    try {
      matrix = JSON.parse(JSON.stringify(rawMatrix));
    } catch {
      matrix = {};
    }
  }

  ROLES.forEach(role => {
    if (!matrix[role.id]) matrix[role.id] = {};
    if (!matrix[role.id].contracts) {
      matrix[role.id].contracts = role.id === 'SUPERVISOR' ? ["view", "create", "edit", "delete"] : [];
    }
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

  return matrix;
}

export async function fetchRbacMatrix() {
  const response = await api.get('/settings?keys=RBAC_MATRIX');
  const setting = response.data?.find((s: any) => s.key === 'RBAC_MATRIX');
  let matrix: any = {};
  if (setting && setting.value) {
    try {
      matrix = typeof setting.value === 'string' ? JSON.parse(setting.value) : setting.value;
    } catch {
      matrix = {};
    }
  }
  return normalizeMatrix(matrix);
}
