import { create } from 'zustand';
import { connectSocket, disconnectSocket } from '../lib/socket';
import type { PermissionsMap } from '../types';

interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
  status?: 'ACTIVE' | 'INACTIVE';
  isSystemAdmin?: boolean;
  isAdmin?: boolean;
  avatar?: string | null;
  profileId?: string | null;
  profile?: {
    id: string;
    name: string;
    isSystemAdmin?: boolean;
    permissions?: PermissionsMap;
  } | null;
  departmentId?: string | null;
  department?: {
    id: string;
    name: string;
  } | null;
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (user: AuthUser, token: string, remember?: boolean) => void;
  updateUser: (partialUser: Partial<AuthUser>) => void;
  logout: () => void;
}

export const useAuth = create<AuthState>((set, get) => {
  const getStoredItem = (key: string) => {
    return localStorage.getItem(key) || sessionStorage.getItem(key);
  };

  const token = getStoredItem('token');
  const user = getStoredItem('user');

  if (token) {
    connectSocket(token);
  }

  return {
    user: user ? JSON.parse(user) : null,
    token: token ? token : null,
    isAuthenticated: !!token,
    login: (user, token, remember) => {
      const useLocal =
        remember !== undefined
          ? remember
          : localStorage.getItem('token') !== null || sessionStorage.getItem('token') === null;
      const storage = useLocal ? localStorage : sessionStorage;
      storage.setItem('token', token);
      storage.setItem('user', JSON.stringify(user));
      connectSocket(token);
      set({ user, token, isAuthenticated: true });
    },
    updateUser: (partialUser) => {
      const state = get();
      if (!state.isAuthenticated || !state.token || !state.user) return;
      const nextUser = { ...state.user, ...partialUser };
      if (localStorage.getItem('token') !== null) {
        localStorage.setItem('user', JSON.stringify(nextUser));
      } else if (sessionStorage.getItem('token') !== null) {
        sessionStorage.setItem('user', JSON.stringify(nextUser));
      }
      set({ user: nextUser });
    },
    logout: () => {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      sessionStorage.removeItem('token');
      sessionStorage.removeItem('user');
      disconnectSocket();
      set({ user: null, token: null, isAuthenticated: false });
    },
  };
});
