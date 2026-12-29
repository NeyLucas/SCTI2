import { useState, useEffect } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { cn, getFileUrl } from "@/lib/utils";
import { LayoutDashboard, MessageSquare, CheckSquare, Server, Library, Users, Settings, UserCircle, BellRing, PackageSearch, ChevronLeft, ChevronRight, Mountain, X, FileSignature, FileCheck, Printer } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useAllPermissions } from "@/hooks/usePermissions";
import { SETTINGS_RESOURCES } from "@/lib/rbac";
import { useSettings } from "@/contexts/SettingsContext";
import { useUnsavedChanges } from "@/contexts/UnsavedChangesContext";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { messageService } from "@/services/messageService";
import { taskService } from "@/services/taskService";
import { getSocket } from "@/lib/socket";

const NAV_ITEMS = [
  { name: 'Dashboard', path: '/', icon: LayoutDashboard, resource: 'dashboard' },
  {
    name: 'Comunicação', path: '/comunicacao', icon: MessageSquare,
    subItems: [
      { name: 'Avisos', path: '/avisos', resource: 'notices' },
      { name: 'Recados', path: '/recados', resource: 'messages' },
    ]
  },
  { name: 'Tarefas', path: '/tarefas', icon: CheckSquare, resource: 'tasks' },
  { name: 'Contratos', path: '/contratos', icon: FileSignature, resource: 'contracts' },
  { name: 'Impressões', path: '/impressoes', icon: Printer, resource: 'printing' },
  { name: 'Lembretes', path: '/lembretes', icon: BellRing, resource: 'reminders' },
  {
    name: 'Recursos', path: '/recursos', icon: Server,
    subItems: [
      { name: 'Wi-Fis', path: '/wifi', resource: 'wifis' },
      { name: 'Senhas', path: '/senhas', resource: 'passwords' },
      { name: 'IPs', path: '/ips', resource: 'network' },
      { name: 'Rede', path: '/rede', resource: 'network' },
    ]
  },
  { name: 'Inventário', path: '/inventario', icon: PackageSearch, resource: 'inventory' },
  { name: 'Termos de Posse', path: '/termos', icon: FileCheck, resource: 'terms', hideWhenResource: 'inventory' },
  {
    name: 'Biblioteca', path: '/biblioteca', icon: Library,
    subItems: [
      { name: 'Links', path: '/links', resource: 'links' },
      { name: 'Arquivos', path: '/arquivos', resource: 'files' },
      { name: 'Ferramentas', path: '/ferramentas', resource: 'tools' },
      { name: 'Base de Conhecimento', path: '/conhecimento', resource: 'knowledge' },
    ]
  },
  { name: 'Usuários', path: '/usuarios', icon: Users, resource: 'users' },
  { name: 'Configurações', path: '/configuracoes', icon: Settings, resources: SETTINGS_RESOURCES },
];

interface SidebarProps {
  isMobileOpen?: boolean;
  onMobileClose?: () => void;
}

const SIDEBAR_SPRING = {
  type: "spring" as const,
  bounce: 0.12,
  duration: 0.38,
};

export function Sidebar({ isMobileOpen = false, onMobileClose }: SidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [expandedMenus, setExpandedMenus] = useState<string[]>(NAV_ITEMS.map(i => i.name));
  const location = useLocation();
  const navigate = useNavigate();
  const { checkPermission } = useAllPermissions();
  const { brandLogo } = useSettings();
  const { isDirty, requestNavigation } = useUnsavedChanges();
  const queryClient = useQueryClient();

  const handleNavClick = (e: React.MouseEvent, targetPath: string, expandIfCollapsed = false) => {
    if (isDirty && targetPath !== location.pathname) {
      e.preventDefault();
      requestNavigation(() => {
        if (expandIfCollapsed && isCollapsed) setIsCollapsed(false);
        navigate(targetPath);
      });
      return;
    }
    if (expandIfCollapsed && isCollapsed) setIsCollapsed(false);
  };

  const canViewMessages = checkPermission('messages', 'view');
  const canViewTasks = checkPermission('tasks', 'view');

  const { data: unreadData } = useQuery({
    queryKey: ['unreadMessagesCount'],
    queryFn: messageService.getUnreadCount,
    enabled: canViewMessages,
    refetchInterval: 30000,
  });

  const { data: myTasksData } = useQuery({
    queryKey: ['myTasksCount'],
    queryFn: taskService.getMyTasksCount,
    enabled: canViewTasks,
    refetchInterval: 30000,
  });

  const unreadCount = unreadData?.total || 0;
  const myTasksCount = (myTasksData?.count || 0) + (myTasksData?.awaitingApprovalCount || 0);
  const awaitingApprovalCount = myTasksData?.awaitingApprovalCount || 0;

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
        className="absolute -right-3 top-7 w-6 h-6 rounded-full bg-card text-primary hidden md:flex items-center justify-center z-30 border border-border cursor-pointer hover:bg-muted transition-colors"
        title={isCollapsed ? "Expandir menu" : "Recolher menu"}
      >
        {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
      </button>

      {isMobileOpen && onMobileClose && (
        <button
          onClick={onMobileClose}
          className="absolute right-3 top-5 md:hidden w-8 h-8 flex items-center justify-center text-white/80 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      )}

      <div className={cn("p-4 border-b border-white/10 flex flex-col items-center justify-center gap-2 shrink-0", isCollapsed ? "px-2" : "")}>
        {brandLogo ? (
          <img src={getFileUrl(brandLogo)} alt="Logo" className={cn("shrink-0 object-contain transition-opacity duration-200", isCollapsed ? "w-9 h-9" : "w-full max-w-[9.5rem] h-12")} />
        ) : (
          <div className={cn("rounded-lg bg-white/15 flex items-center justify-center shrink-0", isCollapsed ? "w-9 h-9" : "w-12 h-12")}>
            <Mountain className={cn("text-white", isCollapsed ? "w-5 h-5" : "w-6 h-6")} />
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden py-3 px-2.5 space-y-0.5 sidebar-scroll">
        {NAV_ITEMS.map((item) => {
          let canViewItem = true;
          let allowedSubItems = item.subItems;

          if (item.resource && !checkPermission(item.resource, 'view')) {
            canViewItem = false;
          }

          if ((item as any).hideWhenResource && checkPermission((item as any).hideWhenResource, 'view')) {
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
                    "w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors mb-0.5",
                    "text-white/75 hover:bg-white/10 hover:text-white cursor-pointer"
                  )}
                  title={isCollapsed ? item.name : undefined}
                >
                  <div className={cn("flex items-center gap-3", isCollapsed && "w-full justify-center")}>
                    <div className="relative flex items-center justify-center shrink-0">
                      <item.icon className="w-4 h-4 shrink-0" />
                      {isCollapsed && badgeCount > 0 && (
                        <span className={cn(
                          "absolute -top-1 -right-1 w-2 h-2 rounded-full ring-2 ring-sidebar",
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
                          "px-1.5 py-0.5 text-[10px] font-semibold text-white rounded-full min-w-[18px] text-center tabular-nums",
                          isAwaitingItem ? "bg-amber-500" : "bg-rose-500"
                        )}>
                          {badgeCount}
                        </span>
                      )}
                      <ChevronRight className={cn("w-3.5 h-3.5 transition-transform shrink-0 opacity-70", isExpanded && "rotate-90")} />
                    </div>
                  )}
                </button>
              ) : (
                <NavLink
                  to={item.path}
                  end={item.path === '/'}
                  title={isCollapsed ? item.name : undefined}
                  className={({ isActive }) => cn(
                    "relative flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors mb-0.5",
                    isActive ? "text-white font-semibold" : "text-white/75 hover:bg-white/10 hover:text-white",
                    isCollapsed ? "justify-center" : "gap-3"
                  )}
                  onClick={(e) => handleNavClick(e, item.path, true)}
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <motion.span
                          layoutId="sidebar-active-pill"
                          className="absolute inset-0 rounded-lg bg-white/20 shadow-xs z-10 pointer-events-none"
                          transition={SIDEBAR_SPRING}
                        />
                      )}
                      <div className="relative z-20 flex items-center justify-center shrink-0">
                        <item.icon className="w-4 h-4 shrink-0" />
                        {isCollapsed && badgeCount > 0 && (
                          <span className={cn(
                            "absolute -top-1 -right-1 w-2 h-2 rounded-full ring-2 ring-primary",
                            isAwaitingItem ? "bg-amber-500" : "bg-rose-500"
                          )} />
                        )}
                      </div>
                      {!isCollapsed && (
                        <>
                          <span className="relative z-20 whitespace-nowrap">{item.name}</span>
                          {badgeCount > 0 && (
                            <span className={cn(
                              "relative z-20 ml-auto px-1.5 py-0.5 text-[10px] font-semibold text-white rounded-full min-w-[18px] text-center tabular-nums",
                              isAwaitingItem ? "bg-amber-500" : "bg-rose-500"
                            )}>
                              {badgeCount}
                            </span>
                          )}
                        </>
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
                    exit={{ height: 0, opacity: 0, overflow: "hidden" }}
                    transition={{ duration: 0.18 }}
                    style={{ overflow: isExpanded ? "visible" : "hidden" }}
                  >
                    <div className="ml-6 mt-0.5 mb-1.5 space-y-0.5 border-l border-white/15 pl-2.5">
                      {allowedSubItems!.map((subItem) => {
                        const subBadge = getSubItemBadgeCount(subItem.name);
                        return (
                          <NavLink
                            key={subItem.name}
                            to={subItem.path}
                            onClick={(e) => handleNavClick(e, subItem.path)}
                            className={({ isActive }) => cn(
                              "relative flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs transition-colors whitespace-nowrap",
                              isActive ? "text-white font-semibold" : "text-white/65 hover:bg-white/10 hover:text-white"
                            )}
                          >
                            {({ isActive }) => (
                              <>
                                {isActive && (
                                  <motion.span
                                    layoutId="sidebar-active-pill"
                                    className="absolute inset-0 rounded-md bg-white/20 shadow-xs z-10 pointer-events-none"
                                    transition={SIDEBAR_SPRING}
                                  />
                                )}
                                <span className="relative z-20 truncate">{subItem.name}</span>
                                {subBadge > 0 && (
                                  <span className="relative z-20 ml-auto px-1.5 py-0.5 text-[10px] font-semibold bg-rose-500 text-white rounded-full min-w-[18px] text-center tabular-nums">
                                    {subBadge}
                                  </span>
                                )}
                              </>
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

      <div className="p-3 border-t border-white/10 bg-black/10 mt-auto shrink-0">
        <NavLink
          to="/perfil"
          title={isCollapsed ? "Meu Perfil" : undefined}
          onClick={(e) => handleNavClick(e, '/perfil', true)}
          className={({ isActive }) => cn(
            "relative flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors",
            isActive ? "text-white font-semibold" : "text-white/75 hover:bg-white/10 hover:text-white",
            isCollapsed ? "justify-center" : "gap-3"
          )}
        >
          {({ isActive }) => (
            <>
              {isActive && (
                <motion.span
                  layoutId="sidebar-active-pill"
                  className="absolute inset-0 rounded-lg bg-white/20 shadow-xs z-10 pointer-events-none"
                  transition={SIDEBAR_SPRING}
                />
              )}
              <UserCircle className="relative z-20 w-4 h-4 shrink-0" />
              {!isCollapsed && <span className="relative z-20 whitespace-nowrap">Meu Perfil</span>}
            </>
          )}
        </NavLink>
      </div>
    </>
  );

  return (
    <>
      <AnimatePresence>
        {isMobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onMobileClose}
            className="fixed inset-0 bg-black/50 z-40 md:hidden"
          />
        )}
      </AnimatePresence>

      <motion.aside
        initial={false}
        animate={{
          width: isCollapsed ? 72 : 240,
          x: isMobileOpen ? 0 : (typeof window !== 'undefined' && window.innerWidth < 768 ? -240 : 0)
        }}
        transition={{ type: "spring", bounce: 0, duration: 0.25 }}
        className={cn(
          "bg-sidebar border-r border-sidebar-border h-full flex-col z-50 fixed md:relative md:translate-x-0 flex",
          isMobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        )}
      >
        {sidebarContent}
      </motion.aside>
    </>
  );
}
