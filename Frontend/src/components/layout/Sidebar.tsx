import { useState, useEffect } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { cn, getFileUrl } from "@/lib/utils";
import { LayoutDashboard, MessageSquare, CheckSquare, Server, Library, Users, Settings, UserCircle, BellRing, PackageSearch, ChevronLeft, ChevronRight, Mountain, X, Smartphone, ScanLine, Package, FileSignature } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useAllPermissions } from "@/hooks/usePermissions";
import { useSettings } from "@/contexts/SettingsContext";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { messageService } from "@/services/messageService";
import { taskService } from "@/services/taskService";
import { getSocket } from "@/lib/socket";

const NAV_ITEMS = [
  { name: 'Dashboard', path: '/', icon: LayoutDashboard },
  {
    name: 'Comunicação', path: '/comunicacao', icon: MessageSquare,
    subItems: [
      { name: 'Avisos', path: '/avisos' },
      { name: 'Recados', path: '/recados' },
    ]
  },
  { name: 'Tarefas', path: '/tarefas', icon: CheckSquare },
  { name: 'Lembretes', path: '/lembretes', icon: BellRing },
  {
    name: 'Recursos', path: '/recursos', icon: Server,
    subItems: [
      { name: 'Wi-Fis', path: '/wifi', resource: 'wifis' },
      { name: 'Senhas', path: '/senhas', resource: 'passwords' },
      { name: 'IPs', path: '/ips', resource: 'network' },
      { name: 'Rede', path: '/rede', resource: 'network' },
    ]
  },
  {
    name: 'Controle', path: '/controle', icon: PackageSearch,
    subItems: [
      { name: 'Inventário', path: '/inventario', resource: 'inventory' },
      { name: 'Celulares & Tablets', path: '/controle/celulares', resource: 'devices' },
      { name: 'Coletores', path: '/controle/coletores', resource: 'collectors' },
      { name: 'Computadores', path: '/controle/notebooks', resource: 'notebooks' },
    ]
  },
  {
    name: 'Biblioteca', path: '/biblioteca', icon: Library,
    subItems: [
      { name: 'Links', path: '/links', resource: 'links' },
      { name: 'Arquivos', path: '/arquivos', resource: 'files' },
      { name: 'Ferramentas', path: '/ferramentas', resource: 'tools' },
      { name: 'Base de Conhecimento', path: '/conhecimento', resource: 'knowledge' },
    ]
  },
  { name: 'Contratos', path: '/contratos', icon: FileSignature, resource: 'contracts' },
  { name: 'Usuários', path: '/usuarios', icon: Users, resource: 'users' },
  { name: 'Configurações', path: '/configuracoes', icon: Settings, resources: ['settings', 'settings_identity', 'settings_policies', 'inventory_integration', 'base_registers', 'settings_diagnostic'] },
];

interface SidebarProps {
  isMobileOpen?: boolean;
  onMobileClose?: () => void;
}

export function Sidebar({ isMobileOpen = false, onMobileClose }: SidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [expandedMenus, setExpandedMenus] = useState<string[]>(NAV_ITEMS.map(i => i.name));
  const location = useLocation();
  const { checkPermission, isLoading } = useAllPermissions();
  const { companyName, brandLogo } = useSettings();
  const queryClient = useQueryClient();

  // Queries para notificações visuais em tempo real
  const { data: unreadData } = useQuery({
    queryKey: ['unreadMessagesCount'],
    queryFn: messageService.getUnreadCount,
    refetchInterval: 30000,
  });

  const { data: myTasksData } = useQuery({
    queryKey: ['myTasksCount'],
    queryFn: taskService.getMyTasksCount,
    refetchInterval: 30000,
  });

  const unreadCount = unreadData?.total || 0;
  const myTasksCount = (myTasksData?.count || 0) + (myTasksData?.awaitingApprovalCount || 0);
  const awaitingApprovalCount = myTasksData?.awaitingApprovalCount || 0;

  // Ouvintes de WebSockets para atualizar os badges em tempo real
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleNewMessage = () => {
      queryClient.invalidateQueries({ queryKey: ['unreadMessagesCount'] });
    };

    const handleMessagesRead = () => {
      queryClient.invalidateQueries({ queryKey: ['unreadMessagesCount'] });
    };

    const handleTaskChange = () => {
      queryClient.invalidateQueries({ queryKey: ['myTasksCount'] });
    };

    socket.on('newMessage', handleNewMessage);
    socket.on('messagesRead', handleMessagesRead);
    socket.on('taskCreated', handleTaskChange);
    socket.on('taskUpdated', handleTaskChange);

    return () => {
      socket.off('newMessage', handleNewMessage);
      socket.off('messagesRead', handleMessagesRead);
      socket.off('taskCreated', handleTaskChange);
      socket.off('taskUpdated', handleTaskChange);
    };
  }, [queryClient]);

  const getItemBadgeCount = (itemName: string) => {
    if (itemName === 'Comunicação') return unreadCount;
    if (itemName === 'Tarefas') return myTasksCount;
    return 0;
  };

  const getSubItemBadgeCount = (subItemName: string) => {
    if (subItemName === 'Recados') return unreadCount;
    return 0;
  };

  // Close mobile menu on route change
  useEffect(() => {
    if (onMobileClose) {
      onMobileClose();
    }
  }, [location.pathname]);

  const handleMenuClick = (name: string, hasSubItems: boolean) => {
    if (isCollapsed) {
      setIsCollapsed(false);
      if (!expandedMenus.includes(name)) {
        setExpandedMenus([...expandedMenus, name]);
      }
    } else if (hasSubItems) {
      if (expandedMenus.includes(name)) {
        setExpandedMenus(expandedMenus.filter(m => m !== name));
      } else {
        setExpandedMenus([...expandedMenus, name]);
      }
    }
  };

  const sidebarContent = (
    <>
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="absolute -right-3 top-8 w-6 h-6 rounded-full bg-white text-primary hidden md:flex items-center justify-center shadow-md z-30 border border-border cursor-pointer hover:bg-muted transition-colors"
      >
        {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
      </button>

      {isMobileOpen && onMobileClose && (
        <button
          onClick={onMobileClose}
          className="absolute right-4 top-6 md:hidden w-8 h-8 flex items-center justify-center text-white/70 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      )}

      <div className={cn("p-4 flex flex-col items-center justify-center gap-2", isCollapsed ? "px-0" : "")}>
        {brandLogo ? (
          <img src={getFileUrl(brandLogo)} alt="Logo" className={cn("shrink-0 object-contain drop-shadow-md transition-all duration-300", isCollapsed ? "w-10 h-10" : "w-full max-w-[10rem] h-16")} />
        ) : (
          <div className={cn("rounded-xl bg-white/20 flex items-center justify-center shadow-lg shadow-black/10 shrink-0 transition-all duration-300", isCollapsed ? "w-10 h-10" : "w-16 h-16")}>
            <Mountain className={cn("text-white transition-all duration-300", isCollapsed ? "w-5 h-5" : "w-8 h-8")} />
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden py-4 px-3 space-y-1 sidebar-scroll">
        {NAV_ITEMS.map((item) => {
          // Filtrar items e sub-items baseados na permissão
          let canViewItem = true;
          let allowedSubItems = item.subItems;

          if (item.resource && !checkPermission(item.resource, 'view')) {
            canViewItem = false;
          }

          if ((item as any).resources) {
            const hasAnyPermission = (item as any).resources.some((res: string) => checkPermission(res, 'view'));
            if (!hasAnyPermission) {
              canViewItem = false;
            }
          }

          if (item.subItems) {
            allowedSubItems = item.subItems.filter(sub => {
              if ((sub as any).resource && !checkPermission((sub as any).resource, 'view')) return false;
              return true;
            });
            // Se o item pai for um agrupador e todos os filhos sumirem, esconde o pai também
            if (allowedSubItems.length === 0) {
              canViewItem = false;
            }
          }

          if (!canViewItem) return null;

          const isExpanded = expandedMenus.includes(item.name);
          const hasSubItems = allowedSubItems && allowedSubItems.length > 0;
          const badgeCount = getItemBadgeCount(item.name);
          const isAwaitingItem = item.name === 'Tarefas' && awaitingApprovalCount > 0;

          return (
            <div key={item.name}>
              {hasSubItems ? (
                <button
                  onClick={() => handleMenuClick(item.name, hasSubItems)}
                  className={cn(
                    "w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors mb-1",
                    "text-white/70 hover:bg-white/5 hover:text-white cursor-pointer"
                  )}
                  title={isCollapsed ? item.name : undefined}
                >
                  <div className={cn("flex items-center gap-3", isCollapsed && "w-full justify-center")}>
                    <div className="relative flex items-center justify-center shrink-0">
                      <item.icon className="w-5 h-5 shrink-0" />
                      {isCollapsed && badgeCount > 0 && (
                        <span className={cn(
                          "absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full ring-2 ring-primary animate-pulse",
                          isAwaitingItem ? "bg-amber-500" : "bg-rose-500"
                        )} />
                      )}
                    </div>
                    {!isCollapsed && <span className="whitespace-nowrap">{item.name}</span>}
                  </div>
                  {!isCollapsed && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {badgeCount > 0 && (
                        <span className={cn(
                          "px-1.5 py-0.2 text-[10px] font-bold text-white rounded-full min-w-[18px] text-center shadow-xs",
                          isAwaitingItem ? "bg-amber-500 animate-pulse" : "bg-rose-500"
                        )}>
                          {badgeCount}
                        </span>
                      )}
                      <ChevronRight className={cn("w-4 h-4 transition-transform shrink-0", isExpanded && "rotate-90")} />
                    </div>
                  )}
                </button>
              ) : (
                <NavLink
                  to={item.path}
                  end={item.path === '/'}
                  title={isCollapsed ? item.name : undefined}
                  className={({ isActive }) => cn(
                    "flex items-center px-3 py-2.5 rounded-lg text-sm font-medium transition-colors mb-1",
                    isActive ? "bg-white/10 text-white shadow-sm" : "text-white/70 hover:bg-white/5 hover:text-white",
                    isCollapsed ? "justify-center" : "gap-3"
                  )}
                  onClick={() => {
                    if (isCollapsed) setIsCollapsed(false);
                  }}
                >
                  <div className="relative flex items-center justify-center shrink-0">
                    <item.icon className="w-5 h-5 shrink-0" />
                    {isCollapsed && badgeCount > 0 && (
                      <span className={cn(
                        "absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full ring-2 ring-primary animate-pulse",
                        isAwaitingItem ? "bg-amber-500" : "bg-rose-500"
                      )} />
                    )}
                  </div>
                  {!isCollapsed && (
                    <>
                      <span className="whitespace-nowrap">{item.name}</span>
                      {badgeCount > 0 && (
                        <span className={cn(
                          "ml-auto px-1.5 py-0.2 text-[10px] font-bold text-white rounded-full min-w-[18px] text-center shadow-xs",
                          isAwaitingItem ? "bg-amber-500 animate-pulse" : "bg-rose-500"
                        )}>
                          {badgeCount}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              )}

              <AnimatePresence>
                {!isCollapsed && hasSubItems && isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="ml-9 mt-1 mb-2 space-y-1 border-l border-white/10 pl-2">
                      {allowedSubItems!.map((subItem) => {
                        const subBadge = getSubItemBadgeCount(subItem.name);
                        return (
                          <NavLink
                            key={subItem.name}
                            to={subItem.path}
                            className={({ isActive }) => cn(
                              "flex items-center justify-between gap-2 px-3 py-1.5 rounded-md text-sm transition-colors whitespace-nowrap",
                              isActive ? "bg-white/10 text-white font-medium" : "text-white/60 hover:bg-white/5 hover:text-white"
                            )}
                          >
                            <span className="truncate">{subItem.name}</span>
                            {subBadge > 0 && (
                              <span className="ml-auto px-1.5 py-0.2 text-[10px] font-bold bg-rose-500 text-white rounded-full min-w-[18px] text-center shadow-xs">
                                {subBadge}
                              </span>
                            )}
                          </NavLink>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      <div className="p-4 border-t border-white/10 bg-black/10 mt-auto shrink-0">
        <NavLink
          to="/perfil"
          title={isCollapsed ? "Meu Perfil" : undefined}
          onClick={() => {
            if (isCollapsed) setIsCollapsed(false);
          }}
          className={({ isActive }) => cn(
            "flex items-center px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
            isActive ? "bg-white/10 text-white" : "text-white/70 hover:bg-white/5 hover:text-white",
            isCollapsed ? "justify-center" : "gap-3"
          )}
        >
          <UserCircle className="w-5 h-5 shrink-0" />
          {!isCollapsed && <span className="whitespace-nowrap">Meu Perfil</span>}
        </NavLink>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile Backdrop */}
      <AnimatePresence>
        {isMobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onMobileClose}
            className="fixed inset-0 bg-background/80 backdrop-blur-sm z-40 md:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <motion.aside
        initial={false}
        animate={{
          width: isCollapsed ? 80 : 256,
          x: isMobileOpen ? 0 : (window.innerWidth < 768 ? -256 : 0) // Hide off-screen on mobile when closed
        }}
        transition={{ type: "spring", bounce: 0, duration: 0.3 }}
        className={cn(
          "bg-primary border-r border-primary-hover h-full flex-col shadow-xl z-50 fixed md:relative md:translate-x-0 flex",
          isMobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        )}
      >
        {sidebarContent}
      </motion.aside>
    </>
  );
}
