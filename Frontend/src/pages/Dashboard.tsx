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
    <div className="space-y-6 animate-in fade-in duration-500 flex flex-col xl:h-full xl:min-h-[700px]">
      <div className="shrink-0">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Dashboard</h1>
        <p className="text-muted-foreground mt-2">Visão geral da infraestrutura e atividades.</p>
      </div>
      
      <div className="grid grid-cols-12 gap-6 flex-1 xl:min-h-0">
        
        {/* Painel Esquerdo: Avisos */}
        <div className="col-span-12 xl:col-span-7 flex flex-col h-[500px] xl:h-full xl:min-h-[500px] order-1">
          <NoticeBoard />
        </div>

        {/* Painel Central: Recursos (3 cards) e Recado (2 cards) - Total 5 rows no XL */}
        <div className="col-span-12 xl:col-span-3 grid grid-cols-1 xl:grid-rows-5 gap-6 xl:h-full xl:min-h-[500px] order-3 xl:order-2">
          <QuickResources />
          <QuickMessage />
        </div>

        {/* Painel Direito: Estatísticas */}
        {isLoading ? (
          <div className="col-span-12 xl:col-span-2 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 xl:grid-cols-1 xl:grid-rows-5 gap-3 xl:h-full xl:min-h-[500px] order-2 xl:order-3">
             {[1, 2, 3, 4, 5].map(i => (
               <div key={i} className="animate-pulse bg-card border rounded-xl h-24 xl:h-full w-full"></div>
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
