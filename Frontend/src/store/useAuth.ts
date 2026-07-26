import { create } from 'zustand';

interface User {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'USER';
  avatar?: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (user: User, token: string) => void;
  logout: () => void;
}

import { connectSocket, disconnectSocket } from '../lib/socket';

export const useAuth = create<AuthState>((set) => {
  const token = localStorage.getItem('token');
  const user = localStorage.getItem('user');

  if (token) {
    connectSocket(token);
  }

  return {
    user: user ? JSON.parse(user) : null,
    token: token ? token : null,
    isAuthenticated: !!token,
    login: (user, token) => {
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      connectSocket(token);
      set({ user, token, isAuthenticated: true });
    },
    logout: () => {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      disconnectSocket();
      set({ user: null, token: null, isAuthenticated: false });
    },
  };
});
