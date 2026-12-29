import { Bell, Menu, Moon, Sun, LogOut, Settings as SettingsIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/store/useAuth";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/theme-provider";
import { getAvatarColor, getAvatarUrl } from "@/lib/utils";
import { useNavigate } from "react-router-dom";
import { useSettings } from "@/contexts/SettingsContext";
import { useNotifications, AppNotification } from "@/contexts/NotificationContext";
import { useUnsavedChanges } from "@/contexts/UnsavedChangesContext";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Check, Info, AlertTriangle, CheckCircle, MessageSquare, XCircle, X } from "lucide-react";
import { GlobalSearch } from "./GlobalSearch";
import { isNotificationSupported, getNotificationPermission, requestNotificationPermission } from "@/lib/browserNotifications";
import { toast } from "sonner";
import { useAllPermissions } from "@/hooks/usePermissions";
import { SETTINGS_RESOURCES } from "@/lib/rbac";

interface HeaderProps {
  onMenuClick?: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const { companyName } = useSettings();
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications();
  const { requestNavigation } = useUnsavedChanges();
  const { checkPermission, profile } = useAllPermissions();
  const canAccessSettings = SETTINGS_RESOURCES.some((res) => checkPermission(res, 'view'));

  const handleLogout = () => {
    requestNavigation(() => {
      logout();
      navigate("/login");
    });
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'SUCCESS': return <CheckCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />;
      case 'WARNING': return <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />;
      case 'ERROR': return <XCircle className="h-4 w-4 text-destructive" />;
      case 'MESSAGE': return <MessageSquare className="h-4 w-4 text-primary" />;
      default: return <Info className="h-4 w-4 text-primary" />;
    }
  };

  const handleNotificationClick = (notif: AppNotification) => {
    markAsRead(notif.id);
    if (notif.link) {
      requestNavigation(() => navigate(notif.link!));
    }
  };
  
  return (
    <header className="h-14 bg-card border-b border-border flex items-center justify-between px-4 sm:px-6 shrink-0 transition-colors">
      <div className="flex items-center gap-2 sm:gap-4 flex-1">
        <Button variant="ghost" size="icon" className="md:hidden" onClick={onMenuClick}>
          <Menu className="w-5 h-5" />
        </Button>
        <GlobalSearch />
      </div>
      
      <div className="flex items-center gap-1.5 sm:gap-3">
        <div className="hidden md:flex items-center text-sm font-semibold text-foreground/85 tracking-tight mr-2">
          {companyName}
        </div>
        <Button 
          variant="ghost" 
          size="icon" 
          onClick={() => setTheme(theme === "light" ? "dark" : "light")}
          title={theme === "light" ? "Mudar para modo escuro" : "Mudar para modo claro"}
        >
          <Moon className="h-4 w-4 block dark:hidden text-muted-foreground" />
          <Sun className="h-4 w-4 hidden dark:block text-muted-foreground" />
          <span className="sr-only">Alternar tema</span>
        </Button>
        
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative">
              <Bell className="w-4 h-4 text-muted-foreground" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-destructive text-white text-[10px] font-bold flex items-center justify-center rounded-full tabular-nums">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80 p-0">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <p className="text-sm font-semibold">Notificações</p>
              <div className="flex items-center gap-1.5">
                {unreadCount > 0 && (
                  <Button variant="ghost" size="sm" className="h-auto p-0 text-xs text-muted-foreground hover:text-primary mr-1" onClick={markAllAsRead}>
                    <Check className="h-3 w-3 mr-1" />
                    Limpar
                  </Button>
                )}
                {canAccessSettings && (
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-6 w-6 text-muted-foreground hover:text-primary cursor-pointer" 
                    title="Configurações de Notificações" 
                    onClick={() => requestNavigation(() => navigate('/configuracoes'))}
                  >
                    <SettingsIcon className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>

            {isNotificationSupported() && getNotificationPermission() === 'default' && (
              <div className="p-3 bg-primary/5 border-b border-border flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 text-foreground font-medium">
                  <Bell className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span>Alertas no navegador?</span>
                </div>
                <Button 
                  size="sm" 
                  variant="default" 
                  className="h-6 text-[11px] px-2.5 font-semibold cursor-pointer"
                  onClick={async (e) => {
                    e.stopPropagation();
                    const res = await requestNotificationPermission();
                    if (res.granted) {
                      toast.success("Notificações do navegador ativadas com sucesso!");
                    }
                  }}
                >
                  Ativar
                </Button>
              </div>
            )}
            <ScrollArea className="h-[300px]">
              {notifications.length === 0 ? (
                <div className="p-6 text-center text-sm text-muted-foreground flex flex-col items-center justify-center h-full">
                  <Bell className="h-7 w-7 mb-2 opacity-20" />
                  Nenhuma notificação
                </div>
              ) : (
                <div className="flex flex-col">
                  {notifications.map((notif) => (
                    <DropdownMenuItem 
                      key={notif.id} 
                      className={`group flex items-start gap-3 p-3.5 cursor-pointer border-b border-border last:border-0 rounded-none focus:bg-muted ${!notif.read ? 'bg-primary/5' : ''}`}
                      onClick={() => handleNotificationClick(notif)}
                    >
                      <div className="mt-0.5 shrink-0">
                        {getNotificationIcon(notif.type)}
                      </div>
                      <div className="flex flex-col gap-1 w-full min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className={`text-sm ${!notif.read ? 'font-semibold' : 'font-medium'} truncate`}>{notif.title}</p>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                              {formatDistanceToNow(new Date(notif.createdAt), { addSuffix: true, locale: ptBR })}
                            </span>
                            <button
                              type="button"
                              title="Remover notificação"
                              className="opacity-0 group-hover:opacity-100 hover:text-destructive hover:bg-destructive/10 p-0.5 rounded transition-opacity cursor-pointer"
                              onClick={(e) => {
                                e.stopPropagation();
                                markAsRead(notif.id);
                              }}
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        <p className="text-xs text-muted-foreground line-clamp-2">{notif.content}</p>
                      </div>
                    </DropdownMenuItem>
                  ))}
                </div>
              )}
            </ScrollArea>
          </DropdownMenuContent>
        </DropdownMenu>
        
        <div className="flex items-center gap-2 sm:gap-3 pl-2 sm:pl-4 border-l border-border ml-1">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-medium leading-none">{user?.name}</p>
            <p className="text-xs text-muted-foreground mt-1">{profile?.name || user?.profile?.name || user?.role}</p>
          </div>
          <Avatar className="h-8 w-8 sm:h-9 sm:w-9">
            <AvatarImage src={getAvatarUrl(user?.avatar)} loading="eager" />
            <AvatarFallback className={`${getAvatarColor(user?.name || '')} text-white font-semibold text-xs`}>
              {user?.name?.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <Button variant="ghost" size="icon" onClick={handleLogout} className="text-muted-foreground hover:text-destructive hidden sm:flex" title="Sair">
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </header>
  );
}
