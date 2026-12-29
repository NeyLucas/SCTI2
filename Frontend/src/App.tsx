import { Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { ThemeProvider } from './components/theme-provider';
import { RouteLoader } from './components/common/RouteLoader';
import { lazyNamed } from './lib/lazyNamed';

const Login = lazyNamed(() => import('./pages/Login'), 'Login');
const Dashboard = lazyNamed(() => import('./pages/Dashboard'), 'Dashboard');
const Tasks = lazyNamed(() => import('./pages/Tasks'), 'Tasks');
const Wifi = lazyNamed(() => import('./pages/Wifi'), 'Wifi');
const Notices = lazyNamed(() => import('./pages/Notices'), 'Notices');
const Messages = lazyNamed(() => import('./pages/Messages'), 'Messages');
const Passwords = lazyNamed(() => import('./pages/Passwords'), 'Passwords');
const IPs = lazyNamed(() => import('./pages/IPs'), 'IPs');
const Network = lazyNamed(() => import('./pages/Network'), 'Network');
const Inventory = lazyNamed(() => import('./pages/Inventory'), 'Inventory');
const Terms = lazyNamed(() => import('./pages/Terms'), 'Terms');
const Links = lazyNamed(() => import('./pages/Links'), 'Links');
const Files = lazyNamed(() => import('./pages/Files'), 'Files');
const Tools = lazyNamed(() => import('./pages/Tools'), 'Tools');
const Knowledge = lazyNamed(() => import('./pages/Knowledge'), 'Knowledge');
const Users = lazyNamed(() => import('./pages/Users'), 'Users');
const Settings = lazyNamed(() => import('./pages/Settings'), 'Settings');
const Profile = lazyNamed(() => import('./pages/Profile'), 'Profile');
const Reminders = lazyNamed(() => import('./pages/Reminders'), 'Reminders');
const Contracts = lazyNamed(() => import('./pages/Contracts'), 'Contracts');
const PrintingCosts = lazyNamed(() => import('./pages/PrintingCosts'), 'PrintingCosts');

import { SettingsProvider } from './contexts/SettingsContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { UnsavedChangesProvider } from './contexts/UnsavedChangesContext';
import { useAllPermissions } from './hooks/usePermissions';
import { getFirstAllowedRoute, SETTINGS_RESOURCES } from './lib/rbac';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 10 * 1000,
      gcTime: 10 * 60 * 1000,
      refetchOnMount: true,
    },
  },
});

function HomeRoute() {
  const { checkPermission, isLoading } = useAllPermissions();

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[50vh]">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (checkPermission('dashboard', 'view')) {
    return <Dashboard />;
  }

  return <Navigate to={getFirstAllowedRoute(checkPermission)} replace />;
}

export default function App() {
  return (
    <ThemeProvider defaultTheme="light" storageKey="serrana-theme">
      <QueryClientProvider client={queryClient}>
        <SettingsProvider>
          <BrowserRouter>
            <NotificationProvider>
              <UnsavedChangesProvider>
              <Suspense fallback={<RouteLoader />}>
                <Routes>
                <Route path="/login" element={<Login />} />

                <Route element={<AppLayout />}>
                  <Route path="/" element={<HomeRoute />} />
                  <Route path="/tarefas" element={<ProtectedRoute resource="tasks"><Tasks /></ProtectedRoute>} />

                  <Route path="/comunicacao" element={<Navigate to="/avisos" replace />} />
                  <Route path="/avisos" element={<ProtectedRoute resource="notices"><Notices /></ProtectedRoute>} />
                  <Route path="/recados" element={<ProtectedRoute resource="messages"><Messages /></ProtectedRoute>} />

                  <Route path="/espaco" element={<Navigate to="/lembretes" replace />} />
                  <Route path="/lembretes" element={<ProtectedRoute resource="reminders"><Reminders /></ProtectedRoute>} />

                  <Route path="/recursos" element={<Navigate to="/wifi" replace />} />
                  <Route path="/wifi" element={<ProtectedRoute resource="wifis"><Wifi /></ProtectedRoute>} />
                  <Route path="/senhas" element={<ProtectedRoute resource="passwords"><Passwords /></ProtectedRoute>} />
                  <Route path="/ips" element={<ProtectedRoute resource="network"><IPs /></ProtectedRoute>} />
                  <Route path="/rede" element={<ProtectedRoute resource="network"><Network /></ProtectedRoute>} />

                  <Route path="/inventario" element={<ProtectedRoute resource="inventory"><Inventory /></ProtectedRoute>} />
                  <Route path="/termos" element={<ProtectedRoute resource="terms"><Terms /></ProtectedRoute>} />
                  <Route path="/controle" element={<Navigate to="/inventario" replace />} />
                  <Route path="/controle/*" element={<Navigate to="/inventario" replace />} />

                  <Route path="/biblioteca" element={<Navigate to="/links" replace />} />
                  <Route path="/links" element={<ProtectedRoute resource="links"><Links /></ProtectedRoute>} />
                  <Route path="/arquivos" element={<ProtectedRoute resource="files"><Files /></ProtectedRoute>} />
                  <Route path="/ferramentas" element={<ProtectedRoute resource="tools"><Tools /></ProtectedRoute>} />
                  <Route path="/conhecimento" element={<ProtectedRoute resource="knowledge"><Knowledge /></ProtectedRoute>} />

                  <Route path="/contratos" element={<ProtectedRoute resource="contracts"><Contracts /></ProtectedRoute>} />
                  <Route path="/impressoes" element={<ProtectedRoute resource="printing"><PrintingCosts /></ProtectedRoute>} />
                  <Route path="/usuarios" element={<ProtectedRoute resource="users"><Users /></ProtectedRoute>} />
                  <Route path="/configuracoes" element={<ProtectedRoute resources={SETTINGS_RESOURCES}><Settings /></ProtectedRoute>} />
                  <Route path="/perfil" element={<Profile />} />

                  <Route path="*" element={<div className="p-8 text-center text-muted-foreground mt-20"><h2>Página em construção</h2></div>} />
                </Route>
                </Routes>
              </Suspense>
              </UnsavedChangesProvider>
            </NotificationProvider>
          </BrowserRouter>
        </SettingsProvider>
        <Toaster position="top-right" richColors />
      </QueryClientProvider>
    </ThemeProvider>
  );
}
