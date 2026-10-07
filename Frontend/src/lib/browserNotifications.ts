/**
 * Utilitário de Notificações do Navegador (Web Notifications API) para o SCTI.
 * Gerencia permissões, preferências do usuário, alertas sonoros e envio de notificações nativas.
 */

export interface BrowserNotificationPreferences {
  enabled: boolean;        // Ativação global das notificações no navegador
  messages: boolean;       // Notificar sobre novos recados e mensagens
  tasks: boolean;          // Notificar sobre demandas e tarefas
  notices: boolean;        // Notificar sobre avisos e comunicados
  sound: boolean;          // Tocar alerta sonoro sutil
}

const STORAGE_KEY = 'scti_browser_notification_prefs_v1';

export const DEFAULT_NOTIFICATION_PREFERENCES: BrowserNotificationPreferences = {
  enabled: false,
  messages: true,
  tasks: true,
  notices: true,
  sound: true,
};

/**
 * Verifica se o navegador atual suporta a API de Notificações.
 */
export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

/**
 * Retorna o estado atual da permissão de notificações do navegador.
 */
export function getNotificationPermission(): NotificationPermission {
  if (!isNotificationSupported()) return 'denied';
  return Notification.permission;
}

/**
 * Carrega as preferências salvas no localStorage.
 */
export function getNotificationPreferences(): BrowserNotificationPreferences {
  const perm = getNotificationPermission();
  const defaultEnabled = perm === 'granted';

  const defaults: BrowserNotificationPreferences = {
    ...DEFAULT_NOTIFICATION_PREFERENCES,
    enabled: defaultEnabled,
  };

  if (typeof window === 'undefined') return defaults;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      ...defaults,
      ...parsed,
      // Se a permissão estiver concedida e não houver desligamento explícito, mantém true
      enabled: perm === 'granted' ? (parsed.enabled ?? true) : false,
    };
  } catch {
    return defaults;
  }
}

/**
 * Salva as preferências no localStorage e emite evento customizado para reatividade.
 */
export function saveNotificationPreferences(prefs: BrowserNotificationPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    window.dispatchEvent(new CustomEvent('scti:notification-prefs-updated', { detail: prefs }));
  } catch (e) {
    console.error('Falha ao salvar preferências de notificação:', e);
  }
}

/**
 * Toca um aviso sonoro sutil e moderno utilizando a Web Audio API (sem dependências externas).
 */
export function playNotificationSound(): void {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const now = ctx.currentTime;

    // Primeiro tom suave (D5 - 587.33Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, now);
    gain1.gain.setValueAtTime(0.12, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.3);

    // Segundo tom harmônico (A5 - 880Hz)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(880, now + 0.1);
    gain2.gain.setValueAtTime(0.14, now + 0.1);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.1);
    osc2.stop(now + 0.5);
  } catch {
    // Silencia em caso de restrições de autoplay do navegador
  }
}

/**
 * Solicita a permissão nativa de notificação ao usuário.
 */
export async function requestNotificationPermission(): Promise<{ granted: boolean; permission: NotificationPermission }> {
  if (!isNotificationSupported()) {
    return { granted: false, permission: 'denied' };
  }

  try {
    const permission = await Notification.requestPermission();
    const granted = permission === 'granted';

    // Se concedido, atualiza as preferências para habilitado
    if (granted) {
      const current = getNotificationPreferences();
      saveNotificationPreferences({ ...current, enabled: true });
    }

    return { granted, permission };
  } catch (error) {
    console.error('Erro ao solicitar permissão de notificação:', error);
    return { granted: false, permission: Notification.permission };
  }
}

export interface SendBrowserNotificationOptions {
  title: string;
  body: string;
  icon?: string;
  tag?: string;
  onClick?: () => void;
}

/**
 * Emite uma notificação nativa no navegador se habilitado e com permissão concedida.
 */
export function sendBrowserNotification(options: SendBrowserNotificationOptions): Notification | null {
  if (!isNotificationSupported()) {
    console.warn('[BrowserNotification] API de notificação não suportada neste ambiente.');
    return null;
  }

  const permission = Notification.permission;
  const prefs = getNotificationPreferences();

  // Verifica se o usuário permitiu no navegador e ativou nas preferências
  if (permission !== 'granted' || !prefs.enabled) {
    console.warn('[BrowserNotification] Notificação não disparada:', {
      permissaoNavegador: permission,
      ativoNasPreferencias: prefs.enabled
    });
    return null;
  }

  // Toca o som caso esteja ativo nas preferências
  if (prefs.sound) {
    playNotificationSound();
  }

  try {
    const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const iconUrl = options.icon || (baseUrl ? `${baseUrl}/Logo-serrana.png` : '/Logo-serrana.png');

    console.log('[BrowserNotification] Disparando notificação:', options.title);

    const notification = new Notification(options.title, {
      body: options.body,
      icon: iconUrl,
      tag: options.tag || `scti-${Date.now()}`,
    });

    notification.onclick = (event) => {
      event.preventDefault();
      try {
        window.focus();
      } catch {}
      if (options.onClick) {
        options.onClick();
      }
      notification.close();
    };

    return notification;
  } catch (error) {
    console.error('Falha ao criar notificação nativa:', error);
    return null;
  }
}
