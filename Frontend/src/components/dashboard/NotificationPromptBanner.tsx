import React, { useState, useEffect } from 'react';
import { Bell, Info, X, Settings as SettingsIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { 
  isNotificationSupported, 
  getNotificationPermission, 
  getNotificationPreferences, 
  requestNotificationPermission 
} from '@/lib/browserNotifications';

const SESSION_DISMISSED_KEY = 'scti_dashboard_notif_prompt_dismissed_v1';

export function NotificationPromptBanner() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'prompt' | 'dismissed_countdown' | 'hidden'>('hidden');
  const [countdown, setCountdown] = useState<number>(5);
  const [isActivating, setIsActivating] = useState<boolean>(false);

  useEffect(() => {
    if (!isNotificationSupported()) return;

    const isDismissed = sessionStorage.getItem(SESSION_DISMISSED_KEY) === 'true';
    if (isDismissed) return;

    const permission = getNotificationPermission();
    const prefs = getNotificationPreferences();

    if (permission === 'granted' && prefs.enabled) {
      return;
    }

    if (permission === 'denied') {
      return;
    }

    setMode('prompt');
  }, []);

  useEffect(() => {
    if (mode !== 'dismissed_countdown') return;

    if (countdown <= 0) {
      setMode('hidden');
      return;
    }

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setMode('hidden');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [mode, countdown]);

  const handleActivate = async () => {
    setIsActivating(true);
    try {
      const res = await requestNotificationPermission();
      if (res.granted) {
        toast.success("Notificações do navegador ativadas com sucesso!");
        sessionStorage.setItem(SESSION_DISMISSED_KEY, 'true');
        setMode('hidden');
      } else {
        toast.info("As notificações não foram ativadas.");
        sessionStorage.setItem(SESSION_DISMISSED_KEY, 'true');
        setMode('hidden');
      }
    } catch (e) {
      console.error(e);
      setMode('hidden');
    } finally {
      setIsActivating(false);
    }
  };

  const handleDismiss = () => {
    sessionStorage.setItem(SESSION_DISMISSED_KEY, 'true');
    setCountdown(5);
    setMode('dismissed_countdown');
  };

  const handleCloseImmediately = () => {
    setMode('hidden');
  };

  if (mode === 'hidden') return null;

  if (mode === 'dismissed_countdown') {
    return (
      <div className="w-full rounded-xl border border-border bg-card p-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Info className="w-4 h-4" />
          </div>
          <p className="text-sm text-foreground">
            Tudo bem! Você ainda poderá ativar as notificações a qualquer momento pelo menu de{' '}
            <button 
              type="button"
              onClick={() => navigate('/configuracoes')}
              className="font-semibold underline text-primary hover:text-primary/80 cursor-pointer inline-flex items-center gap-1"
            >
              <SettingsIcon className="w-3.5 h-3.5 inline" />
              Configurações na aba Geral
            </button>
            .
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-medium px-2.5 py-1 rounded-md bg-muted border border-border text-muted-foreground tabular-nums">
            Fechando em {countdown}s
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground hover:text-foreground cursor-pointer"
            onClick={handleCloseImmediately}
            title="Fechar agora"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full rounded-xl border border-primary/20 bg-primary/5 p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
      <div className="flex items-start sm:items-center gap-3.5 min-w-0">
        <div className="w-9 h-9 rounded-lg bg-primary/15 text-primary flex items-center justify-center shrink-0">
          <Bell className="w-4 h-4" />
        </div>
        <div className="space-y-0.5">
          <h4 className="text-sm font-semibold text-foreground">
            Ativar notificações no navegador?
          </h4>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Receba avisos instantâneos de novos recados da equipe e demandas importantes na sua área de trabalho, mesmo com o SCTI em segundo plano.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 w-full md:w-auto justify-end pt-1 md:pt-0">
        <Button
          variant="ghost"
          size="sm"
          className="text-xs h-9 px-3.5 text-muted-foreground hover:text-foreground cursor-pointer"
          onClick={handleDismiss}
        >
          Agora não
        </Button>
        <Button
          variant="default"
          size="sm"
          className="text-xs h-9 px-4 font-semibold gap-1.5 cursor-pointer"
          onClick={handleActivate}
          disabled={isActivating}
        >
          <Bell className="w-3.5 h-3.5" />
          {isActivating ? 'Ativando...' : 'Ativar'}
        </Button>
      </div>
    </div>
  );
}
