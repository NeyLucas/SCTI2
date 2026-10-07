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
    if (user) {
      fetchNotifications();

      const socket = getSocket();
      if (socket) {
        socket.on('new_notification', (newNotif: AppNotification) => {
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

          // Dispara notificação nativa do navegador (se habilitada nas configurações pelo usuário)
          const prefs = getNotificationPreferences();
          let shouldTriggerBrowser = false;
          if (newNotif.type === 'MESSAGE' && prefs.messages) {
            shouldTriggerBrowser = true;
          } else if (prefs.tasks && (newNotif.type === 'INFO' || newNotif.type === 'SUCCESS' || newNotif.type === 'WARNING' || newNotif.type === 'ERROR')) {
            shouldTriggerBrowser = true;
          }

          if (shouldTriggerBrowser) {
            sendBrowserNotification({
              title: newNotif.title,
              body: newNotif.content,
              tag: newNotif.entityId ? `entity-${newNotif.entityId}-${Date.now()}` : `notif-${newNotif.id}-${Date.now()}`,
              onClick: () => {
                if (newNotif.link) {
                  if (newNotif.type === 'MESSAGE' && newNotif.entityId) {
                    navigate('/recados', { state: { userId: newNotif.entityId } });
                  } else {
                    navigate(newNotif.link);
                  }
                }
              }
            });
          }
        });

        socket.on('notification_removed', ({ id }: { id: string }) => {
          setNotifications(prev => prev.filter(n => n.id !== id));
          setUnreadCount(prev => Math.max(0, prev - 1));
        });

        socket.on('all_notifications_removed', () => {
          setNotifications([]);
          setUnreadCount(0);
        });

        socket.on('notifications_cleared_by_entity', ({ type, entityId }: { type?: string, entityId: string }) => {
          setNotifications(prev => prev.filter(n => !(n.entityId === entityId && (!type || n.type === type))));
          fetchNotifications();
        });

        socket.on('notifications_cleared_by_entities', ({ entityIds }: { entityIds: string[] }) => {
          setNotifications(prev => prev.filter(n => !entityIds.includes(n.entityId || '')));
          fetchNotifications();
        });
      }

      return () => {
        if (socket) {
          socket.off('new_notification');
          socket.off('notification_removed');
          socket.off('all_notifications_removed');
          socket.off('notifications_cleared_by_entity');
          socket.off('notifications_cleared_by_entities');
        }
      };
    } else {
      setNotifications([]);
      setUnreadCount(0);
    }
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
