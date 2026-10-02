import { useNavigate } from 'react-router-dom';
import { CheckSquare, BellRing, FileText, PackageSearch, FileSignature } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAllPermissions } from '@/hooks/usePermissions';
import { cn } from '@/lib/utils';

interface StatsCardsProps {
  tasksCount: number;
  remindersCount: number;
  articlesCount: number;
  inventoryCount: number;
  contractsCount?: number;
}

export function StatsCards({ tasksCount, remindersCount, articlesCount, inventoryCount, contractsCount = 0 }: StatsCardsProps) {
  const navigate = useNavigate();
  const { checkPermission } = useAllPermissions();

  return (
    <div className="col-span-12 xl:col-span-2 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 xl:grid-cols-1 xl:auto-rows-fr gap-2 xl:gap-3 xl:h-full xl:min-h-0 order-2 xl:order-3">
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

      <Card 
        className={cn(
          "relative overflow-hidden flex flex-col justify-center cursor-pointer transition-all p-2 xl:p-0",
          tasksCount > 0 ? "border-primary/60 ring-1 ring-primary/40 shadow-sm bg-primary/[0.02]" : "hover:border-primary"
        )} 
        onClick={() => navigate('/tarefas')}
      >
        <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 blur-3xl -mr-10 -mt-10"></div>
        
        {/* Desktop Layout */}
        <div className="hidden xl:block">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 relative z-10 gap-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <CardTitle className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold truncate">Tarefas</CardTitle>
              {tasksCount > 0 && (
                <span className="inline-flex items-center px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-primary text-primary-foreground shadow-xs animate-pulse shrink-0">
                  Atribuídas
                </span>
              )}
            </div>
            <div className={cn(
              "w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors relative",
              tasksCount > 0 ? "bg-primary text-white shadow-sm shadow-primary/30" : "bg-primary/20 text-primary"
            )}>
              <CheckSquare className="h-3.5 w-3.5" />
              {tasksCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span>
                </span>
              )}
            </div>
          </CardHeader>
          <CardContent className="relative z-10 pb-4">
            <div className="flex items-baseline gap-2">
              <div className="text-3xl font-black tracking-tighter text-foreground">{tasksCount}</div>
              {tasksCount > 0 && (
                <span className="text-[10px] font-semibold text-primary">para você</span>
              )}
            </div>
            <p className="text-[10px] text-muted-foreground mt-0.5 truncate">Na fila de atendimento</p>
          </CardContent>
        </div>

        {/* Mobile Layout */}
        <div className="flex xl:hidden flex-col items-center justify-center gap-1 relative z-10">
          <div className="relative">
            <CheckSquare className="h-5 w-5 text-primary" />
            {tasksCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
              </span>
            )}
          </div>
          <div className="text-lg sm:text-xl font-black tracking-tighter">{tasksCount}</div>
        </div>
      </Card>

      {checkPermission('contracts', 'view') && (
        <Card className="relative overflow-hidden flex flex-col justify-center cursor-pointer hover:border-purple-500 transition-colors p-2 xl:p-0" onClick={() => navigate('/contratos')}>
          <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/10 blur-3xl -mr-10 -mt-10"></div>
          
          {/* Desktop Layout */}
          <div className="hidden xl:block">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 relative z-10 gap-1">
              <CardTitle className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold truncate">Contratos</CardTitle>
              <div className="w-7 h-7 rounded-lg bg-purple-500/20 flex items-center justify-center text-purple-500 shrink-0">
                <FileSignature className="h-3.5 w-3.5" />
              </div>
            </CardHeader>
            <CardContent className="relative z-10 pb-4">
              <div className="text-3xl font-black tracking-tighter">{contractsCount}</div>
              <p className="text-[10px] text-muted-foreground mt-0.5 truncate">Contratos vigentes</p>
            </CardContent>
          </div>

          {/* Mobile Layout */}
          <div className="flex xl:hidden flex-col items-center justify-center gap-1 relative z-10">
            <FileSignature className="h-5 w-5 text-purple-500" />
            <div className="text-lg sm:text-xl font-black tracking-tighter">{contractsCount}</div>
          </div>
        </Card>
      )}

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
