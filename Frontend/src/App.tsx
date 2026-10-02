import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { ThemeProvider } from './components/theme-provider';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Tasks } from './pages/Tasks';
import { Wifi } from './pages/Wifi';
import { Notices } from './pages/Notices';
import { Messages } from './pages/Messages';
import { Passwords } from './pages/Passwords';
import { IPs } from './pages/IPs';
import { Network } from './pages/Network';
import { Inventory } from './pages/Inventory';
import { Mobiles } from './pages/Mobiles';
import { Collectors } from './pages/Collectors';
import { Notebooks } from './pages/Notebooks';
import { Links } from './pages/Links';
import { Files } from './pages/Files';
import { Tools } from './pages/Tools';
import { Knowledge } from './pages/Knowledge';
import { Users } from './pages/Users';
import { Settings } from './pages/Settings';
import { Profile } from './pages/Profile';
import { Reminders } from './pages/Reminders';
import { Contracts } from './pages/Contracts';

import { SettingsProvider } from './contexts/SettingsContext';
import { NotificationProvider } from './contexts/NotificationContext';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 10 * 1000, // 10 segundos: permite revalidação rápida sem congelar por 5 minutos
      gcTime: 10 * 60 * 1000, // Mantém dados em memória por 10 minutos para transições instantâneas
      refetchOnMount: true, // Revalida em background ao montar a tela enquanto exibe o cache existente
    },
  },
});

export default function App() {
  return (
    <ThemeProvider defaultTheme="light" storageKey="serrana-theme">
      <QueryClientProvider client={queryClient}>
        <SettingsProvider>
          <BrowserRouter>
            <NotificationProvider>
              <Routes>
          <Route path="/login" element={<Login />} />
          
          <Route element={<AppLayout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/tarefas" element={<ProtectedRoute><Tasks /></ProtectedRoute>} />
            
            <Route path="/comunicacao" element={<Navigate to="/avisos" replace />} />
            <Route path="/avisos" element={<Notices />} />
            <Route path="/recados" element={<Messages />} />
            
            <Route path="/espaco" element={<Navigate to="/lembretes" replace />} />
            <Route path="/lembretes" element={<Reminders />} />

            <Route path="/recursos" element={<Navigate to="/wifi" replace />} />
            <Route path="/wifi" element={<ProtectedRoute resource="wifis"><Wifi /></ProtectedRoute>} />
            <Route path="/senhas" element={<ProtectedRoute resource="passwords"><Passwords /></ProtectedRoute>} />
            <Route path="/ips" element={<ProtectedRoute resource="network"><IPs /></ProtectedRoute>} />
            <Route path="/rede" element={<ProtectedRoute resource="network"><Network /></ProtectedRoute>} />

            <Route path="/controle" element={<Navigate to="/inventario" replace />} />
            <Route path="/inventario" element={<ProtectedRoute resource="inventory"><Inventory /></ProtectedRoute>} />
            <Route path="/controle/celulares" element={<ProtectedRoute resource="devices"><Mobiles /></ProtectedRoute>} />
            <Route path="/controle/coletores" element={<ProtectedRoute resource="collectors"><Collectors /></ProtectedRoute>} />
            <Route path="/controle/notebooks" element={<ProtectedRoute resource="notebooks"><Notebooks /></ProtectedRoute>} />

            <Route path="/biblioteca" element={<Navigate to="/links" replace />} />
            <Route path="/links" element={<ProtectedRoute resource="links"><Links /></ProtectedRoute>} />
            <Route path="/arquivos" element={<ProtectedRoute resource="files"><Files /></ProtectedRoute>} />
            <Route path="/ferramentas" element={<ProtectedRoute resource="tools"><Tools /></ProtectedRoute>} />
            <Route path="/conhecimento" element={<ProtectedRoute resource="knowledge"><Knowledge /></ProtectedRoute>} />

            <Route path="/contratos" element={<ProtectedRoute resource="contracts"><Contracts /></ProtectedRoute>} />
            <Route path="/usuarios" element={<ProtectedRoute resource="users"><Users /></ProtectedRoute>} />
            <Route path="/configuracoes" element={<ProtectedRoute resources={['settings', 'settings_identity', 'settings_policies', 'inventory_integration', 'base_registers', 'settings_diagnostic']}><Settings /></ProtectedRoute>} />
            <Route path="/perfil" element={<Profile />} />
            
            <Route path="*" element={<div className="p-8 text-center text-muted-foreground mt-20"><h2>Página em construção</h2></div>} />
          </Route>
              </Routes>
            </NotificationProvider>
          </BrowserRouter>
        </SettingsProvider>
        <Toaster position="top-right" richColors />
      </QueryClientProvider>
    </ThemeProvider>
  );
}
