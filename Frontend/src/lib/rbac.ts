import {
  Users,
  LayoutList,
  Package,
  Wifi,
  KeyRound,
  BookOpen,
  Link,
  Wrench,
  FolderSync,
  Settings,
  Building2,
  Flag,
  Activity,
  LayoutGrid,
  ShieldAlert,
  FileSignature,
  LayoutDashboard,
  Bell,
  MessageSquare,
  BellRing,
  FileCheck,
  Briefcase,
  Printer,
} from "lucide-react";

export const ACTIONS = [
  { id: "view", label: "Visualizar" },
  { id: "attach_signed", label: "Anexar Assinado" },
  { id: "create", label: "Criar" },
  { id: "edit", label: "Editar" },
  { id: "return", label: "Registrar Devolução" },
  { id: "delete", label: "Excluir" },
];

export const SETTINGS_RESOURCES = [
  "settings",
  "settings_identity",
  "settings_policies",
  "base_registers",
  "departments",
  "branches",
  "base_categories",
  "priority_management",
  "settings_diagnostic",
];

export const MODULE_GROUPS = [
  {
    id: "geral",
    label: "Geral",
    modules: [
      {
        id: "general_screens",
        label: "Acessos Gerais",
        icon: LayoutDashboard,
        fullWidth: true,
        actions: [],
        groupedModules: [
          { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, action: "view" },
          { id: "messages", label: "Recados", icon: MessageSquare, action: "view" },
          { id: "reminders", label: "Lembretes", icon: BellRing, action: "view" },
        ],
      },
      { id: "notices", label: "Mural de Avisos", icon: Bell, actions: ["view", "create", "edit", "delete"] },
      { id: "tasks", label: "Tarefas & Demandas", icon: LayoutList, actions: ["view", "create", "edit", "delete"] },
      { id: "users", label: "Usuários & Equipe", icon: Users, actions: ["view", "create", "edit", "delete"] },
      { id: "contracts", label: "Contratos de TI", icon: FileSignature, actions: ["view", "create", "edit", "delete"] },
      { id: "printing", label: "Impressões", icon: Printer, actions: ["view", "create", "edit", "delete"] },
    ],
  },
  {
    id: "inventario",
    label: "Inventário",
    modules: [
      { id: "inventory", label: "Inventário Geral", icon: Package, actions: ["view", "create", "edit", "delete"] },
      { id: "terms", label: "Termos de Responsabilidade", icon: FileCheck, actions: ["view", "attach_signed", "edit", "return", "delete"] },
    ],
  },
  {
    id: "redes_acessos",
    label: "Recursos",
    modules: [
      { id: "network", label: "Redes & IPs", icon: Wifi, actions: ["view", "create", "edit", "delete"] },
      { id: "passwords", label: "Cofre de Senhas", icon: KeyRound, actions: ["view", "create", "edit", "delete"] },
      { id: "wifis", label: "Wi-Fis", icon: Wifi, actions: ["view", "create", "edit", "delete"] },
    ],
  },
  {
    id: "biblioteca",
    label: "Biblioteca",
    modules: [
      { id: "knowledge", label: "Base de Conhecimento", icon: BookOpen, actions: ["view", "create", "edit", "delete"] },
      { id: "links", label: "Links Úteis", icon: Link, actions: ["view", "create", "edit", "delete"] },
      { id: "tools", label: "Ferramentas", icon: Wrench, actions: ["view", "create", "edit", "delete"] },
      { id: "files", label: "Arquivos & Docs", icon: FolderSync, actions: ["view", "create", "edit", "delete"] },
    ],
  },
  {
    id: "configuracoes",
    label: "Configurações",
    modules: [
      { id: "settings_identity", label: "Identidade", icon: Settings, actions: ["view", "edit"] },
      { id: "settings_policies", label: "Políticas", icon: ShieldAlert, actions: ["view", "edit"] },
      { id: "settings", label: "Controle de Acessos", icon: ShieldAlert, actions: ["view", "edit"] },
      {
        id: "base_registers",
        label: "Cadastros Base",
        icon: LayoutGrid,
        actions: ["view"],
        subModules: [
          { id: "departments", label: "Setores", icon: Briefcase, actions: ["view", "create", "edit", "delete"], colorClass: "text-amber-600 dark:text-amber-400", bgClass: "bg-amber-500/10" },
          { id: "branches", label: "Filiais", icon: Building2, actions: ["view", "create", "edit", "delete"], colorClass: "text-red-500", bgClass: "bg-red-500/10" },
          { id: "base_categories", label: "Categorias", icon: Package, actions: ["view", "create", "edit", "delete"], colorClass: "text-green-500", bgClass: "bg-green-500/10" },
          { id: "priority_management", label: "Gestão de Prioridades", icon: Flag, actions: ["view", "create", "edit", "delete"], colorClass: "text-blue-500", bgClass: "bg-blue-500/10" },
        ],
      },
      { id: "settings_diagnostic", label: "Diagnóstico", icon: Activity, actions: ["view"] },
    ],
  },
];

const LANDING_ROUTE_ORDER: Array<{ path: string; resource?: string; resources?: string[] }> = [
  { path: "/", resource: "dashboard" },
  { path: "/senhas", resource: "passwords" },
  { path: "/inventario", resource: "inventory" },
  { path: "/termos", resource: "terms" },
  { path: "/tarefas", resource: "tasks" },
  { path: "/avisos", resource: "notices" },
  { path: "/recados", resource: "messages" },
  { path: "/lembretes", resource: "reminders" },
  { path: "/contratos", resource: "contracts" },
  { path: "/impressoes", resource: "printing" },
  { path: "/wifi", resource: "wifis" },
  { path: "/ips", resource: "network" },
  { path: "/links", resource: "links" },
  { path: "/arquivos", resource: "files" },
  { path: "/ferramentas", resource: "tools" },
  { path: "/conhecimento", resource: "knowledge" },
  { path: "/usuarios", resource: "users" },
  { path: "/configuracoes", resources: SETTINGS_RESOURCES },
];

export function getFirstAllowedRoute(
  checkPermission: (resource: string, action: any) => boolean
): string {
  for (const entry of LANDING_ROUTE_ORDER) {
    if (entry.resource && checkPermission(entry.resource, "view")) {
      return entry.path;
    }
    if (entry.resources && entry.resources.some((res) => checkPermission(res, "view"))) {
      return entry.path;
    }
  }
  return "/perfil";
}
