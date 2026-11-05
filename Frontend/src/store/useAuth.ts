import { create } from 'zustand';
import { connectSocket, disconnectSocket } from '../lib/socket';

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  isAdmin?: boolean;
  avatar?: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (user: User, token: string, remember?: boolean) => void;
  logout: () => void;
}

export const useAuth = create<AuthState>((set) => {
  // Inicialização: checar os dois storages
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
    login: (user, token, remember = true) => {
      const storage = remember ? localStorage : sessionStorage;
      storage.setItem('token', token);
      storage.setItem('user', JSON.stringify(user));
      connectSocket(token);
      set({ user, token, isAuthenticated: true });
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
