import { useEffect } from 'react';
import { StatsCards } from '@/components/dashboard/StatsCards';
import { NoticeBoard } from '@/components/dashboard/NoticeBoard';
import { QuickResources } from '@/components/dashboard/QuickResources';
import { QuickMessage } from '@/components/dashboard/QuickMessage';
import { NotificationPromptBanner } from '@/components/dashboard/NotificationPromptBanner';
import { DashboardService, DashboardStats } from '@/services/dashboardService';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getSocket } from '@/lib/socket';
import { useAllPermissions } from '@/hooks/usePermissions';

export function Dashboard() {
  const queryClient = useQueryClient();
  const { checkPermission } = useAllPermissions();
  const canViewNotices = checkPermission('notices', 'view');
  const canViewMessages = checkPermission('messages', 'view');

  const { data: stats, isLoading } = useQuery<DashboardStats>({
    queryKey: ['dashboardStats'],
    queryFn: DashboardService.getStats
  });

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleTaskChange = () => {
      queryClient.invalidateQueries({ queryKey: ['dashboardStats'] });
    };

    socket.on('taskCreated', handleTaskChange);
    socket.on('taskUpdated', handleTaskChange);

    return () => {
      socket.off('taskCreated', handleTaskChange);
      socket.off('taskUpdated', handleTaskChange);
    };
  }, [queryClient]);

  return (
    <div className="flex flex-col w-full max-w-[1420px] 2xl:max-w-[1480px] mx-auto min-h-[calc(100vh-120px)]">
      <div className="shrink-0 mb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Dashboard</h1>
      </div>
      
      <div className="flex-1 flex flex-col justify-center my-auto w-full space-y-6">
        <NotificationPromptBanner />

        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_370px_185px] gap-6 items-start">
          {/* Painel Esquerdo: Avisos */}
          <div className="flex flex-col order-1">
            {canViewNotices && <NoticeBoard />}
          </div>

          {/* Painel Central: Recursos e Recado */}
          <div className="flex flex-col gap-6 order-3 xl:order-2 w-full xl:w-[370px]">
            <QuickResources />
            {canViewMessages && <QuickMessage />}
          </div>

          {/* Painel Direito: Estatísticas */}
          {isLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 xl:flex xl:flex-col gap-3 order-2 xl:order-3 w-full xl:w-[185px]">
              {[1, 2, 3, 4, 5].map(i => (
                <div key={i} className="bg-card border border-border rounded-xl h-[110px] xl:h-[128px] w-full shrink-0" />
              ))}
            </div>
          ) : (
            <StatsCards 
              tasksCount={stats?.tasksCount || 0}
              remindersCount={stats?.remindersCount || 0}
              articlesCount={stats?.articlesCount || 0}
              inventoryCount={stats?.inventoryCount || 0}
              contractsCount={stats?.contractsCount || 0}
            />
          )}
        </div>
      </div>
    </div>
  );
}
