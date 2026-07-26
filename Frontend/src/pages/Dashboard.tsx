import { StatsCards } from '@/components/dashboard/StatsCards';
import { NoticeBoard } from '@/components/dashboard/NoticeBoard';
import { QuickResources } from '@/components/dashboard/QuickResources';
import { QuickMessage } from '@/components/dashboard/QuickMessage';
import { DashboardService, DashboardStats } from '@/services/dashboardService';
import { useQuery } from '@tanstack/react-query';
import { MOCK_NOTICES, MOCK_USERS } from "@/mocks/db";

export function Dashboard() {
  const { data: stats, isLoading } = useQuery<DashboardStats>({
    queryKey: ['dashboardStats'],
    queryFn: DashboardService.getStats
  });

  const activeNotices = MOCK_NOTICES.filter(n => n.active);

  return (
    <div className="space-y-6 animate-in fade-in duration-500 h-full flex flex-col min-h-0">
      <div className="shrink-0">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Dashboard</h1>
        <p className="text-muted-foreground mt-2">Visão geral da infraestrutura e atividades.</p>
      </div>
      
      <div className="grid grid-cols-12 gap-6 flex-1 min-h-0">
        
        {/* Painel Esquerdo: Avisos */}
        <div className="col-span-12 xl:col-span-7 flex flex-col min-h-0 h-[500px] xl:h-auto">
          <NoticeBoard activeNotices={activeNotices} />
        </div>

        {/* Painel Central: Recursos (3 cards) e Recado (2 cards) - Total 5 rows no XL */}
        <div className="col-span-12 xl:col-span-3 grid grid-rows-1 xl:grid-rows-5 gap-6 xl:h-full min-h-0">
          <QuickResources />
          <QuickMessage users={MOCK_USERS} />
        </div>

        {/* Painel Direito: Estatísticas (4 rows) */}
        {isLoading ? (
          <div className="col-span-12 xl:col-span-2 grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-1 xl:grid-rows-4 gap-5 xl:h-full xl:min-h-0">
             {[1, 2, 3, 4].map(i => (
               <div key={i} className="animate-pulse bg-card border rounded-xl h-24 xl:h-auto w-full"></div>
             ))}
          </div>
        ) : (
          <StatsCards 
            tasksCount={stats?.tasksCount || 0}
            remindersCount={stats?.remindersCount || 0}
            articlesCount={stats?.articlesCount || 42}
            inventoryCount={stats?.inventoryCount || 46}
          />
        )}
      </div>
    </div>
  );
}
