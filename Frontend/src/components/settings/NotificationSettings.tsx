import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Bell, 
  MessageSquare, 
  LayoutList, 
  Volume2, 
  Sparkles, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle,
  Info,
  Laptop
} from "lucide-react";
import { toast } from "sonner";
import { 
  isNotificationSupported, 
  getNotificationPermission, 
  getNotificationPreferences, 
  saveNotificationPreferences, 
  requestNotificationPermission, 
  sendBrowserNotification,
  BrowserNotificationPreferences 
} from "@/lib/browserNotifications";

export function NotificationSettings() {
  const supported = isNotificationSupported();
  const [permission, setPermission] = useState<NotificationPermission>(getNotificationPermission());
  const [preferences, setPreferences] = useState<BrowserNotificationPreferences>(getNotificationPreferences());
  const [isRequesting, setIsRequesting] = useState(false);

  useEffect(() => {
    const handleUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<BrowserNotificationPreferences>;
      if (customEvent.detail) {
        setPreferences(customEvent.detail);
      } else {
        setPreferences(getNotificationPreferences());
      }
      setPermission(getNotificationPermission());
    };

    window.addEventListener('scti:notification-prefs-updated', handleUpdate);
    window.addEventListener('focus', () => {
      setPermission(getNotificationPermission());
    });

    return () => {
      window.removeEventListener('scti:notification-prefs-updated', handleUpdate);
    };
  }, []);

  const handleToggleGlobal = async (checked: boolean) => {
    if (!supported) {
      toast.error("Este navegador não suporta a API de notificações nativas.");
      return;
    }

    if (checked) {
      if (permission === 'denied') {
        toast.error("As notificações estão bloqueadas no seu navegador. Para permitir, clique no ícone de cadeado na barra de endereços do site e habilite as Notificações.");
        return;
      }

      if (permission === 'default') {
        setIsRequesting(true);
        const { granted, permission: newPerm } = await requestNotificationPermission();
        setIsRequesting(false);
        setPermission(newPerm);

        if (!granted) {
          toast.warning("Permissão não concedida. As notificações do navegador não puderam ser ativadas.");
          const updated = { ...preferences, enabled: false };
          setPreferences(updated);
          saveNotificationPreferences(updated);
          return;
        }

        toast.success("Permissão concedida! As notificações do navegador foram ativadas.");
        const updated = { ...preferences, enabled: true };
        setPreferences(updated);
        saveNotificationPreferences(updated);
        return;
      }

      // Se já estava granted
      const updated = { ...preferences, enabled: true };
      setPreferences(updated);
      saveNotificationPreferences(updated);
      toast.success("Notificações do navegador ativadas.");
    } else {
      const updated = { ...preferences, enabled: false };
      setPreferences(updated);
      saveNotificationPreferences(updated);
      toast.info("Notificações do navegador desativadas.");
    }
  };

  const handleToggleOption = (key: keyof Omit<BrowserNotificationPreferences, 'enabled'>, checked: boolean) => {
    const updated = { ...preferences, [key]: checked };
    setPreferences(updated);
    saveNotificationPreferences(updated);
  };

  const handleTestNotification = () => {
    if (!supported) {
      toast.error("Seu navegador não suporta notificações.");
      return;
    }

    if (permission !== 'granted') {
      toast.warning("Você precisa autorizar as notificações no navegador antes de testar.");
      return;
    }

    if (!preferences.enabled) {
      toast.warning("Ative a opção 'Notificações no Navegador' acima para receber notificações.");
      return;
    }

    const testNotif = sendBrowserNotification({
      title: "💬 SCTI - Notificação de Teste",
      body: "Excelente! As notificações do navegador estão configuradas e funcionando corretamente.",
      tag: "test-notification-" + Date.now(),
      onClick: () => {
        toast.info("Você clicou na notificação do navegador!");
      }
    });

    if (testNotif) {
      toast.success("Notificação de teste enviada para o seu navegador!");
    } else {
      toast.error("Não foi possível emitir a notificação. Verifique se o navegador está bloqueando.");
    }
  };

  const renderPermissionBadge = () => {
    if (!supported) {
      return (
        <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20 gap-1.5 py-1 px-3">
          <XCircle className="w-3.5 h-3.5" />
          Não Suportado
        </Badge>
      );
    }

    switch (permission) {
      case 'granted':
        return (
          <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 gap-1.5 py-1 px-3">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Permissão Concedida
          </Badge>
        );
      case 'denied':
        return (
          <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20 gap-1.5 py-1 px-3">
            <XCircle className="w-3.5 h-3.5" />
            Bloqueado no Navegador
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 gap-1.5 py-1 px-3">
            <AlertTriangle className="w-3.5 h-3.5" />
            Aguardando Autorização
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-primary" />
                <CardTitle>Notificações do Navegador</CardTitle>
              </div>
              <CardDescription>
                Receba alertas nativos na área de trabalho e na barra de notificações mesmo quando o SCTI estiver em segundo plano ou minimizado.
              </CardDescription>
            </div>
            <div className="shrink-0">
              {renderPermissionBadge()}
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Instrução em caso de permissão bloqueada */}
          {permission === 'denied' && (
            <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/20 flex items-start gap-3 text-destructive">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="text-sm space-y-1">
                <p className="font-semibold">Notificações bloqueadas neste navegador</p>
                <p className="text-muted-foreground">
                  Para permitir, clique no ícone de <strong>cadeado ou configurações</strong> ao lado do endereço do site na barra superior do navegador, altere a permissão de <strong>Notificações</strong> para <strong>Permitir</strong> e recarregue a página.
                </p>
              </div>
            </div>
          )}

          {/* Banner de permissão pendente */}
          {permission === 'default' && (
            <div className="p-4 rounded-lg bg-primary/5 border border-primary/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Info className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-semibold text-foreground">Autorize o SCTI no seu navegador</p>
                  <p className="text-muted-foreground">
                    Clique em &quot;Solicitar Permissão&quot; para permitir que o navegador exiba balões de alerta para recados e mensagens.
                  </p>
                </div>
              </div>
              <Button 
                onClick={async () => {
                  setIsRequesting(true);
                  const res = await requestNotificationPermission();
                  setIsRequesting(false);
                  setPermission(res.permission);
                  if (res.granted) {
                    toast.success("Permissão concedida com sucesso!");
                  }
                }} 
                disabled={isRequesting}
                size="sm"
                className="shrink-0"
              >
                <Sparkles className="w-4 h-4 mr-2" />
                {isRequesting ? "Aguardando..." : "Solicitar Permissão"}
              </Button>
            </div>
          )}

          {/* Ativação Geral */}
          <div className="flex items-center justify-between p-4 rounded-xl border bg-muted/30">
            <div className="space-y-0.5 pr-4">
              <div className="flex items-center gap-2">
                <Laptop className="w-4 h-4 text-primary" />
                <span className="text-base font-semibold text-foreground">Ativar Notificações no Navegador</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Habilita o envio de notificações push nativas na sua área de trabalho.
              </p>
            </div>
            <Switch
              checked={preferences.enabled && permission === 'granted'}
              onCheckedChange={handleToggleGlobal}
              disabled={!supported || permission === 'denied'}
            />
          </div>

          {/* Configurações Granulares */}
          <div className="space-y-4 pt-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Tipos de Alerta do Navegador
            </h4>

            <div className="divide-y divide-border rounded-xl border bg-card">
              {/* Recados e Mensagens */}
              <div className="flex items-center justify-between p-4">
                <div className="flex items-start gap-3 pr-4">
                  <div className="p-2 rounded-lg bg-blue-500/10 text-blue-500 shrink-0 mt-0.5">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-sm font-medium text-foreground">Recados e Mensagens</span>
                    <p className="text-xs text-muted-foreground">
                      Emitir notificação nativa sempre que você receber um recado ou chat direto de um colega da equipe.
                    </p>
                  </div>
                </div>
                <Switch
                  checked={preferences.messages}
                  onCheckedChange={(checked) => handleToggleOption('messages', checked)}
                  disabled={!preferences.enabled || permission !== 'granted'}
                />
              </div>

              {/* Demandas e Tarefas */}
              <div className="flex items-center justify-between p-4">
                <div className="flex items-start gap-3 pr-4">
                  <div className="p-2 rounded-lg bg-amber-500/10 text-amber-500 shrink-0 mt-0.5">
                    <LayoutList className="w-4 h-4" />
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-sm font-medium text-foreground">Demandas e Tarefas</span>
                    <p className="text-xs text-muted-foreground">
                      Emitir notificação quando uma nova tarefa for atribuída a você ou aguardar sua aprovação.
                    </p>
                  </div>
                </div>
                <Switch
                  checked={preferences.tasks}
                  onCheckedChange={(checked) => handleToggleOption('tasks', checked)}
                  disabled={!preferences.enabled || permission !== 'granted'}
                />
              </div>

              {/* Comunicados e Avisos */}
              <div className="flex items-center justify-between p-4">
                <div className="flex items-start gap-3 pr-4">
                  <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0 mt-0.5">
                    <Bell className="w-4 h-4" />
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-sm font-medium text-foreground">Comunicados e Avisos</span>
                    <p className="text-xs text-muted-foreground">
                      Emitir notificação quando um novo comunicado for publicado no mural de avisos da TI.
                    </p>
                  </div>
                </div>
                <Switch
                  checked={preferences.notices}
                  onCheckedChange={(checked) => handleToggleOption('notices', checked)}
                  disabled={!preferences.enabled || permission !== 'granted'}
                />
              </div>

              {/* Alerta Sonoro */}
              <div className="flex items-center justify-between p-4">
                <div className="flex items-start gap-3 pr-4">
                  <div className="p-2 rounded-lg bg-purple-500/10 text-purple-500 shrink-0 mt-0.5">
                    <Volume2 className="w-4 h-4" />
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-sm font-medium text-foreground">Alerta Sonoro</span>
                    <p className="text-xs text-muted-foreground">
                      Tocar um tom suave e harmônico ao receber uma notificação no navegador.
                    </p>
                  </div>
                </div>
                <Switch
                  checked={preferences.sound}
                  onCheckedChange={(checked) => handleToggleOption('sound', checked)}
                  disabled={!preferences.enabled || permission !== 'granted'}
                />
              </div>
            </div>
          </div>

          {/* Botão de Teste */}
          <div className="pt-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-t border-border">
            <p className="text-xs text-muted-foreground">
              Quer testar como o alerta aparece no seu sistema operacional? Clique no botão ao lado.
            </p>
            <Button 
              variant="outline" 
              onClick={handleTestNotification}
              disabled={!preferences.enabled || permission !== 'granted'}
              className="shrink-0 gap-2"
            >
              <Sparkles className="w-4 h-4 text-primary" />
              Testar Notificação
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
