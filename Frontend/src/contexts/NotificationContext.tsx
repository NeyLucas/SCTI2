import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/store/useAuth';
import { getSocket } from '@/lib/socket';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';

export type NotificationType = 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR' | 'MESSAGE';

export interface AppNotification {
  id: string;
  title: string;
  content: string;
  type: NotificationType;
  read: boolean;
  link?: string | null;
  createdAt: string;
}

interface NotificationContextData {
  notifications: AppNotification[];
  unreadCount: number;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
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
          setNotifications(prev => [newNotif, ...prev]);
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
        });
      }

      return () => {
        if (socket) {
          socket.off('new_notification');
        }
      };
    } else {
      setNotifications([]);
      setUnreadCount(0);
    }
  }, [user]);

  const markAsRead = async (id: string) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Failed to mark notification as read', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch (error) {
      console.error('Failed to mark all notifications as read', error);
    }
  };

  return (
    <NotificationContext.Provider value={{ notifications, unreadCount, markAsRead, markAllAsRead, fetchNotifications }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  return useContext(NotificationContext);
}
