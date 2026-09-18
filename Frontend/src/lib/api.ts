import axios from 'axios';
import { useAuth } from '@/store/useAuth';

const getApiUrl = () => {
  if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL;
  if (import.meta.env.PROD) return '/api';
  return `${window.location.protocol}//${window.location.hostname}:3000/api`;
};

export const api = axios.create({
  baseURL: getApiUrl(),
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
  config.headers['Cache-Control'] = 'no-cache';
  config.headers['Pragma'] = 'no-cache';
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Não redirecionar/recarregar se o erro 401 vier de uma tentativa de login ou rota pública
      if (error.config?.url?.includes('/auth/login') || error.config?.url?.includes('/settings/public') || error.config?.url?.includes('/auth/setup-status')) {
        return Promise.reject(error);
      }
      // Token expirado ou inválido
      useAuth.getState().logout();
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);
