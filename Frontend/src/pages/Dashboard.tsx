import { useEffect } from 'react';
import { StatsCards } from '@/components/dashboard/StatsCards';
import { NoticeBoard } from '@/components/dashboard/NoticeBoard';
import { QuickResources } from '@/components/dashboard/QuickResources';
import { QuickMessage } from '@/components/dashboard/QuickMessage';
import { DashboardService, DashboardStats } from '@/services/dashboardService';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAllPermissions } from '@/hooks/usePermissions';
import { getSocket } from '@/lib/socket';

export function Dashboard() {
  const { checkPermission, isLoading: permissionsLoading } = useAllPermissions();
  const queryClient = useQueryClient();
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
    <div className="space-y-6 animate-in fade-in duration-500 flex flex-col pb-6">
      <div className="shrink-0">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Dashboard</h1>
        <p className="text-muted-foreground mt-2">Visão geral da infraestrutura e atividades.</p>
      </div>
      
      <div className="grid grid-cols-12 gap-6 items-start">
        
        {/* Painel Esquerdo: Avisos */}
        <div className="col-span-12 xl:col-span-7 flex flex-col order-1">
          <NoticeBoard />
        </div>

        {/* Painel Central: Recursos e Recado */}
        <div className="col-span-12 xl:col-span-3 flex flex-col gap-6 order-3 xl:order-2">
          <QuickResources />
          <QuickMessage />
        </div>

        {/* Painel Direito: Estatísticas */}
        {isLoading ? (
          <div className="col-span-12 xl:col-span-2 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 xl:flex xl:flex-col gap-3 order-2 xl:order-3">
             {[1, 2, 3, 4, 5].map(i => (
               <div key={i} className="animate-pulse bg-card border rounded-xl h-[122px] w-full shrink-0"></div>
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
  );
}
