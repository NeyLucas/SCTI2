import { useState, useEffect } from "react";
import { Outlet, Navigate } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { useAuth } from "@/store/useAuth";
import { useQueryClient } from "@tanstack/react-query";
import { getSocket } from "@/lib/socket";
import { api } from "@/lib/api";

export function AppLayout() {
  const { isAuthenticated, user, login, logout } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const queryClient = useQueryClient();

  // Re-sincroniza o usuário autenticado (incluindo avatar) com o servidor ao montar,
  // garantindo que dados atualizados em outra sessão/dispositivo não fiquem defasados.
  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;

    api
      .get('/auth/me')
      .then((res) => {
        if (cancelled || !res.data?.user) return;
        const current = useAuth.getState().user;
        const currentToken = useAuth.getState().token || '';
        login({ ...current, ...res.data.user }, currentToken);
      })
      .catch(() => {
        // Sessão expirada/inválida é tratada pelo interceptor de 401.
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, login]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleUserUpdated = (updatedUser: any) => {
      if (!updatedUser) return;

      if (user && user.id === updatedUser.id) {
        if (updatedUser.status === 'INACTIVE') {
          logout();
          return;
        }
        const currentToken = useAuth.getState().token || '';
        login({ ...user, ...updatedUser }, currentToken);
        queryClient.invalidateQueries({ queryKey: ['my-access-profile'] });
      }

      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['scoped-users'] });
      queryClient.invalidateQueries({ queryKey: ['notices'] });
      queryClient.invalidateQueries({ queryKey: ['messages'] });
      queryClient.invalidateQueries({ queryKey: ['knowledge'] });
      queryClient.invalidateQueries({ queryKey: ['boardTasks'] });
      queryClient.invalidateQueries({ queryKey: ['requestedTasks'] });
      queryClient.invalidateQueries({ queryKey: ['historyTasks'] });

      window.dispatchEvent(new CustomEvent('user:avatar_updated', { detail: updatedUser }));
    };

    const handleRbacUpdated = () => {
      queryClient.invalidateQueries({ queryKey: ['my-access-profile'] });
      queryClient.invalidateQueries({ queryKey: ['access-profiles'] });
      queryClient.invalidateQueries({ queryKey: ['scoped-users'] });
    };

    socket.on('user:updated', handleUserUpdated);
    socket.on('rbac:updated', handleRbacUpdated);
    socket.on('settings:updated', handleRbacUpdated);

    return () => {
      socket.off('user:updated', handleUserUpdated);
      socket.off('rbac:updated', handleRbacUpdated);
      socket.off('settings:updated', handleRbacUpdated);
    };
  }, [user, queryClient, login, logout]);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="flex h-screen bg-background overflow-hidden relative">
      <Sidebar isMobileOpen={isMobileMenuOpen} onMobileClose={() => setIsMobileMenuOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header onMenuClick={() => setIsMobileMenuOpen(true)} />
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
