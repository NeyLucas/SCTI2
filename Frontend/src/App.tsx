import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppLayout } from './components/layout/AppLayout';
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

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export default function App() {
  return (
    <ThemeProvider defaultTheme="light" storageKey="serrana-theme">
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <Routes>
          <Route path="/login" element={<Login />} />
          
          <Route element={<AppLayout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/tarefas" element={<Tasks />} />
            
            <Route path="/comunicacao" element={<Navigate to="/avisos" replace />} />
            <Route path="/avisos" element={<Notices />} />
            <Route path="/recados" element={<Messages />} />
            
            <Route path="/espaco" element={<Navigate to="/lembretes" replace />} />
            <Route path="/lembretes" element={<Reminders />} />

            <Route path="/recursos" element={<Navigate to="/wifi" replace />} />
            <Route path="/wifi" element={<Wifi />} />
            <Route path="/senhas" element={<Passwords />} />
            <Route path="/ips" element={<IPs />} />
            <Route path="/rede" element={<Network />} />

            <Route path="/controle" element={<Navigate to="/inventario" replace />} />
            <Route path="/inventario" element={<Inventory />} />
            <Route path="/controle/celulares" element={<Mobiles />} />
            <Route path="/controle/coletores" element={<Collectors />} />
            <Route path="/controle/notebooks" element={<Notebooks />} />

            <Route path="/biblioteca" element={<Navigate to="/links" replace />} />
            <Route path="/links" element={<Links />} />
            <Route path="/arquivos" element={<Files />} />
            <Route path="/ferramentas" element={<Tools />} />
            <Route path="/conhecimento" element={<Knowledge />} />

            <Route path="/usuarios" element={<Users />} />
            <Route path="/configuracoes" element={<Settings />} />
            <Route path="/perfil" element={<Profile />} />
            
            <Route path="*" element={<div className="p-8 text-center text-muted-foreground mt-20"><h2>Página em construção</h2></div>} />
          </Route>
        </Routes>
        </BrowserRouter>
        <Toaster position="top-right" richColors />
      </QueryClientProvider>
    </ThemeProvider>
  );
}
