import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/store/useAuth';
import { getSocket } from '@/lib/socket';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { sendBrowserNotification, getNotificationPreferences } from '@/lib/browserNotifications';

export type NotificationType = 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR' | 'MESSAGE';

export interface AppNotification {
  id: string;
  title: string;
  content: string;
  type: NotificationType;
  read: boolean;
  link?: string | null;
  entityId?: string | null;
  createdAt: string;
}

interface NotificationContextData {
  notifications: AppNotification[];
  unreadCount: number;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  clearEntityNotifications: (entityId: string, type?: NotificationType) => void;
  fetchNotifications: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextData>({} as NotificationContextData);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const { user } = useAuth();
  const navigate = useNavigate();

  const fetchNotifications = async () => {
    if (!user) return;
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.notifications);
      setUnreadCount(res.data.unreadCount);
    } catch (error) {
      console.error('Failed to fetch notifications', error);
    }
  };

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    fetchNotifications();

    let lastNotifiedMsgTime = 0;
    let lastNotifiedSenderId = '';

    const setupSocket = (socketInstance: any) => {
      if (!socketInstance) return null;

      const handleNewNotification = (newNotif: AppNotification) => {
        console.log('[NotificationContext] new_notification recebida:', newNotif);
        setNotifications(prev => {
          const existingIndex = prev.findIndex(n => 
            n.id === newNotif.id || 
            (n.type === newNotif.type && n.entityId && newNotif.entityId && n.entityId === newNotif.entityId)
          );
          if (existingIndex >= 0) {
            const copy = [...prev];
            copy[existingIndex] = newNotif;
            return copy;
          }
          return [newNotif, ...prev];
        });
        
        setUnreadCount(prev => prev + 1);

        // Pop a toast based on type
        const action = newNotif.link ? {
          label: 'Ver',
          onClick: () => navigate(newNotif.link as string)
        } : undefined;

        if (newNotif.type === 'ERROR') {
          toast.error(newNotif.title, { description: newNotif.content, action });
        } else if (newNotif.type === 'SUCCESS') {
          toast.success(newNotif.title, { description: newNotif.content, action });
        } else if (newNotif.type === 'MESSAGE') {
          toast(newNotif.title, { description: newNotif.content, action, icon: '💬' });
        } else if (newNotif.type === 'WARNING') {
          toast.warning(newNotif.title, { description: newNotif.content, action });
        } else {
          toast.info(newNotif.title, { description: newNotif.content, action });
        }

        // Dispara notificação nativa para alertas de tarefas e comunicados (recados são tratados pelo newMessage)
        if (newNotif.type !== 'MESSAGE') {
          const prefs = getNotificationPreferences();
          if (prefs.tasks && (newNotif.type === 'INFO' || newNotif.type === 'SUCCESS' || newNotif.type === 'WARNING' || newNotif.type === 'ERROR')) {
            sendBrowserNotification({
              title: newNotif.title,
              body: newNotif.content,
              tag: newNotif.entityId ? `entity-${newNotif.entityId}-${Date.now()}` : `notif-${newNotif.id}-${Date.now()}`,
              onClick: () => {
                if (newNotif.link) {
                  navigate(newNotif.link);
                }
              }
            });
          }
        }
      };

      const handleNewMessage = (msg: any) => {
        if (!msg || msg.senderId === user.id) return;
        console.log('[NotificationContext] newMessage recebida:', msg);

        const now = Date.now();
        if (msg.senderId === lastNotifiedSenderId && now - lastNotifiedMsgTime < 2000) {
          return; // Previne duplicidade em rajada
        }
        lastNotifiedSenderId = msg.senderId;
        lastNotifiedMsgTime = now;

        const prefs = getNotificationPreferences();
        if (prefs.messages) {
          sendBrowserNotification({
            title: `💬 Recado de ${msg.sender?.name || 'Novo Recado'}`,
            body: msg.content || (msg.attachments?.length ? 'Enviou um anexo' : 'Novo recado recebido'),
            tag: `scti-msg-${msg.senderId}-${now}`,
            onClick: () => {
              navigate('/recados', { state: { userId: msg.senderId } });
            }
          });
        }
      };

      const handleNotificationRemoved = ({ id }: { id: string }) => {
        setNotifications(prev => prev.filter(n => n.id !== id));
        setUnreadCount(prev => Math.max(0, prev - 1));
      };

      const handleAllNotificationsRemoved = () => {
        setNotifications([]);
        setUnreadCount(0);
      };

      const handleClearedByEntity = ({ type, entityId }: { type?: string, entityId: string }) => {
        setNotifications(prev => prev.filter(n => !(n.entityId === entityId && (!type || n.type === type))));
        fetchNotifications();
      };

      const handleClearedByEntities = ({ entityIds }: { entityIds: string[] }) => {
        setNotifications(prev => prev.filter(n => !entityIds.includes(n.entityId || '')));
        fetchNotifications();
      };

      socketInstance.on('new_notification', handleNewNotification);
      socketInstance.on('newMessage', handleNewMessage);
      socketInstance.on('notification_removed', handleNotificationRemoved);
      socketInstance.on('all_notifications_removed', handleAllNotificationsRemoved);
      socketInstance.on('notifications_cleared_by_entity', handleClearedByEntity);
      socketInstance.on('notifications_cleared_by_entities', handleClearedByEntities);

      return () => {
        socketInstance.off('new_notification', handleNewNotification);
        socketInstance.off('newMessage', handleNewMessage);
        socketInstance.off('notification_removed', handleNotificationRemoved);
        socketInstance.off('all_notifications_removed', handleAllNotificationsRemoved);
        socketInstance.off('notifications_cleared_by_entity', handleClearedByEntity);
        socketInstance.off('notifications_cleared_by_entities', handleClearedByEntities);
      };
    };

    let cleanup = setupSocket(getSocket());

    const handleSocketConnected = (e: any) => {
      console.log('[NotificationContext] Socket conectado/reativado, vinculando listeners...');
      if (cleanup) cleanup();
      cleanup = setupSocket(e.detail || getSocket());
    };

    window.addEventListener('scti:socket-connected', handleSocketConnected);

    return () => {
      window.removeEventListener('scti:socket-connected', handleSocketConnected);
      if (cleanup) cleanup();
    };
  }, [user]);

  // Ao clicar em uma notificação individual, apaga ela automaticamente
  const markAsRead = async (id: string) => {
    // Remoção otimista imediata da interface
    setNotifications(prev => prev.filter(n => n.id !== id));
    setUnreadCount(prev => Math.max(0, prev - 1));
    try {
      await api.put(`/notifications/${id}/read`);
    } catch (error) {
      console.error('Failed to mark notification as read', error);
      fetchNotifications();
    }
  };

  // Ao clicar em 'Marcar todas como lidas', apaga todas as notificações
  const markAllAsRead = async () => {
    setNotifications([]);
    setUnreadCount(0);
    try {
      await api.put('/notifications/read-all');
    } catch (error) {
      console.error('Failed to mark all notifications as read', error);
      fetchNotifications();
    }
  };

  // Limpa notificações por entidade localmente (ex: ao abrir um chat ou aprovar tarefa)
  const clearEntityNotifications = (entityId: string, type?: NotificationType) => {
    setNotifications(prev => prev.filter(n => !(n.entityId === entityId && (!type || n.type === type))));
    setUnreadCount(prev => {
      const removed = notifications.filter(n => n.entityId === entityId && (!type || n.type === type)).length;
      return Math.max(0, prev - removed);
    });
  };

  return (
    <NotificationContext.Provider value={{ notifications, unreadCount, markAsRead, markAllAsRead, clearEntityNotifications, fetchNotifications }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  return useContext(NotificationContext);
}
