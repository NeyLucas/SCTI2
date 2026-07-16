import { create } from 'zustand';

interface User {
  id: string;
  name: string;
  email: string;
  role: 'Admin' | 'Supervisor' | 'Assistente' | 'Estagiário' | 'Aprendiz';
  avatar?: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (user: User, token: string) => void;
  logout: () => void;
}

export const useAuth = create<AuthState>((set) => ({
  user: {
    id: '1',
    name: 'Administrador TI',
    email: 'admin@serrana.com.br',
    role: 'Admin',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Felix'
  },
  token: 'mock-token-para-desenvolvimento',
  isAuthenticated: true, // Auto login for preview purposes
  login: (user, token) => set({ user, token, isAuthenticated: true }),
  logout: () => set({ user: null, token: null, isAuthenticated: false }),
}));
