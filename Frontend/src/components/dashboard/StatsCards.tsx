import { useNavigate } from 'react-router-dom';
import { CheckSquare, BellRing, FileText, PackageSearch } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAllPermissions } from '@/hooks/usePermissions';

interface StatsCardsProps {
  tasksCount: number;
  remindersCount: number;
  articlesCount: number;
  inventoryCount: number;
}

export function StatsCards({ tasksCount, remindersCount, articlesCount, inventoryCount }: StatsCardsProps) {
  const navigate = useNavigate();
  const { checkPermission } = useAllPermissions();

  return (
    <div className="col-span-12 xl:col-span-2 grid grid-cols-4 xl:grid-cols-1 xl:grid-rows-4 gap-2 xl:gap-5 xl:h-full xl:min-h-0 order-2 xl:order-3">
      {checkPermission('inventory', 'view') && (
        <Card className="relative overflow-hidden flex flex-col justify-center cursor-pointer hover:border-blue-500 transition-colors p-2 xl:p-0" onClick={() => navigate('/inventario')}>
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 blur-3xl -mr-10 -mt-10"></div>
          
          {/* Desktop Layout */}
          <div className="hidden xl:block">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 relative z-10 gap-1">
              <CardTitle className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold truncate">Inventário</CardTitle>
              <div className="w-7 h-7 rounded-lg bg-blue-500/20 flex items-center justify-center text-blue-500 shrink-0">
                <PackageSearch className="h-3.5 w-3.5" />
              </div>
            </CardHeader>
            <CardContent className="relative z-10 pb-4">
              <div className="text-3xl font-black tracking-tighter">{inventoryCount}</div>
              <p className="text-[10px] text-muted-foreground mt-0.5 truncate">Equipamentos</p>
            </CardContent>
          </div>

          {/* Mobile Layout */}
          <div className="flex xl:hidden flex-col items-center justify-center gap-1 relative z-10">
            <PackageSearch className="h-5 w-5 text-blue-500" />
            <div className="text-lg sm:text-xl font-black tracking-tighter">{inventoryCount}</div>
          </div>
        </Card>
      )}

      <Card className="relative overflow-hidden flex flex-col justify-center cursor-pointer hover:border-primary transition-colors p-2 xl:p-0" onClick={() => navigate('/tarefas')}>
        <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 blur-3xl -mr-10 -mt-10"></div>
        
        {/* Desktop Layout */}
        <div className="hidden xl:block">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 relative z-10 gap-1">
            <CardTitle className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold truncate">Tarefas</CardTitle>
            <div className="w-7 h-7 rounded-lg bg-primary/20 flex items-center justify-center text-primary shrink-0">
              <CheckSquare className="h-3.5 w-3.5" />
            </div>
          </CardHeader>
          <CardContent className="relative z-10 pb-4">
            <div className="text-3xl font-black tracking-tighter">{tasksCount}</div>
            <p className="text-[10px] text-muted-foreground mt-0.5 truncate">Na fila de atendimento</p>
          </CardContent>
        </div>

        {/* Mobile Layout */}
        <div className="flex xl:hidden flex-col items-center justify-center gap-1 relative z-10">
          <CheckSquare className="h-5 w-5 text-primary" />
          <div className="text-lg sm:text-xl font-black tracking-tighter">{tasksCount}</div>
        </div>
      </Card>

      <Card className="relative overflow-hidden flex flex-col justify-center cursor-pointer hover:border-warning transition-colors p-2 xl:p-0" onClick={() => navigate('/lembretes')}>
        <div className="absolute top-0 right-0 w-32 h-32 bg-warning/10 blur-3xl -mr-10 -mt-10"></div>
        
        {/* Desktop Layout */}
        <div className="hidden xl:block">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 relative z-10 gap-1">
            <CardTitle className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold truncate">Lembretes</CardTitle>
            <div className="w-7 h-7 rounded-lg bg-warning/20 flex items-center justify-center text-warning shrink-0">
              <BellRing className="h-3.5 w-3.5" />
            </div>
          </CardHeader>
          <CardContent className="relative z-10 pb-4">
            <div className="text-3xl font-black tracking-tighter">{remindersCount}</div>
            <p className="text-[10px] text-muted-foreground mt-0.5 truncate">Lembretes ativos</p>
          </CardContent>
        </div>

        {/* Mobile Layout */}
        <div className="flex xl:hidden flex-col items-center justify-center gap-1 relative z-10">
          <BellRing className="h-5 w-5 text-warning" />
          <div className="text-lg sm:text-xl font-black tracking-tighter">{remindersCount}</div>
        </div>
      </Card>

      {checkPermission('knowledge', 'view') && (
        <Card className="relative overflow-hidden flex flex-col justify-center cursor-pointer hover:border-success transition-colors p-2 xl:p-0" onClick={() => navigate('/conhecimento')}>
          <div className="absolute top-0 right-0 w-32 h-32 bg-success/10 blur-3xl -mr-10 -mt-10"></div>
          
          {/* Desktop Layout */}
          <div className="hidden xl:block">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 relative z-10 gap-1">
              <CardTitle className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold truncate">Artigos</CardTitle>
              <div className="w-7 h-7 rounded-lg bg-success/20 flex items-center justify-center text-success shrink-0">
                <FileText className="h-3.5 w-3.5" />
              </div>
            </CardHeader>
            <CardContent className="relative z-10 pb-4">
              <div className="text-3xl font-black tracking-tighter">{articlesCount}</div>
              <p className="text-[10px] text-muted-foreground mt-0.5 truncate">Base de conhecimento</p>
            </CardContent>
          </div>

          {/* Mobile Layout */}
          <div className="flex xl:hidden flex-col items-center justify-center gap-1 relative z-10">
            <FileText className="h-5 w-5 text-success" />
            <div className="text-lg sm:text-xl font-black tracking-tighter">{articlesCount}</div>
          </div>
        </Card>
      )}
    </div>
  );
}
