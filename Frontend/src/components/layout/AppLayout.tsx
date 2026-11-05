import { useState, useEffect } from "react";
import { Outlet, Navigate } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { useAuth } from "@/store/useAuth";
import { useQueryClient } from "@tanstack/react-query";
import { getSocket } from "@/lib/socket";

export function AppLayout() {
  const { isAuthenticated, user, login } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleUserUpdated = (updatedUser: any) => {
      if (!updatedUser) return;

      if (user && user.id === updatedUser.id) {
        const currentToken = useAuth.getState().token || '';
        login({ ...user, ...updatedUser }, currentToken);
      }

      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['notices'] });
      queryClient.invalidateQueries({ queryKey: ['messages'] });
      queryClient.invalidateQueries({ queryKey: ['knowledge'] });
      queryClient.invalidateQueries({ queryKey: ['boardTasks'] });
      queryClient.invalidateQueries({ queryKey: ['requestedTasks'] });
      queryClient.invalidateQueries({ queryKey: ['historyTasks'] });

      window.dispatchEvent(new CustomEvent('user:avatar_updated', { detail: updatedUser }));
    };

    socket.on('user:updated', handleUserUpdated);

    return () => {
      socket.off('user:updated', handleUserUpdated);
    };
  }, [user, queryClient, login]);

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
