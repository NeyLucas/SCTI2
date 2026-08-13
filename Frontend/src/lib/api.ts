import axios from 'axios';
import { useAuth } from '@/store/useAuth';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = useAuth.getState().token;
  if (config.data instanceof FormData) {
    delete config.headers['Content-Type'];
  }
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Não redirecionar/recarregar se o erro 401 vier de uma tentativa de login
      if (error.config?.url?.includes('/auth/login')) {
        return Promise.reject(error);
      }
      // Token expirado ou inválido
      useAuth.getState().logout();
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);
