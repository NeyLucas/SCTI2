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
    <div className="col-span-12 xl:col-span-2 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 xl:grid-cols-1 xl:grid-rows-5 gap-3 xl:h-full xl:min-h-[500px] order-2 xl:order-3">
      {checkPermission('inventory', 'view') && (
        <Card 
          className="relative overflow-hidden flex flex-col justify-between cursor-pointer hover:border-blue-500 hover:shadow-sm transition-all p-3.5 xl:p-3 2xl:p-3.5 h-[106px] xl:h-full min-h-[96px]" 
          onClick={() => navigate('/inventario')}
        >
          <div className="absolute top-0 right-0 w-28 h-28 bg-blue-500/10 blur-2xl -mr-8 -mt-8 pointer-events-none"></div>
          
          <div className="flex items-center justify-between space-y-0 relative z-10 gap-1">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold truncate">Inventário</span>
            <div className="w-7 h-7 rounded-lg bg-blue-500/15 flex items-center justify-center text-blue-500 shrink-0">
              <PackageSearch className="h-3.5 w-3.5" />
            </div>
          </div>
          
          <div className="relative z-10">
            <div className="text-2xl 2xl:text-3xl font-black tracking-tight text-foreground leading-none">{inventoryCount}</div>
            <p className="text-[10px] text-muted-foreground mt-1 truncate">Equipamentos</p>
          </div>
        </Card>
      )}

      <Card 
        className={cn(
          "relative overflow-hidden flex flex-col justify-between cursor-pointer transition-all p-3.5 xl:p-3 2xl:p-3.5 h-[106px] xl:h-full min-h-[96px]",
          tasksCount > 0 ? "border-primary/60 ring-1 ring-primary/40 shadow-sm bg-primary/[0.02]" : "hover:border-primary hover:shadow-sm"
        )} 
        onClick={() => navigate('/tarefas')}
      >
        <div className="absolute top-0 right-0 w-28 h-28 bg-primary/10 blur-2xl -mr-8 -mt-8 pointer-events-none"></div>
        
        <div className="flex items-center justify-between space-y-0 relative z-10 gap-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold truncate">Tarefas</span>
            {tasksCount > 0 && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[8.5px] font-bold bg-primary text-primary-foreground shadow-xs animate-pulse shrink-0">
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
              <span className="absolute -top-1 -right-1 flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
              </span>
            )}
          </div>
        </div>

        <div className="relative z-10">
          <div className="flex items-baseline gap-2 leading-none">
            <div className="text-2xl 2xl:text-3xl font-black tracking-tight text-foreground">{tasksCount}</div>
            {tasksCount > 0 && (
              <span className="text-[10px] font-semibold text-primary">para você</span>
            )}
          </div>
          <p className="text-[10px] text-muted-foreground mt-1 truncate">Na fila de atendimento</p>
        </div>
      </Card>

      {checkPermission('contracts', 'view') && (
        <Card 
          className="relative overflow-hidden flex flex-col justify-between cursor-pointer hover:border-purple-500 hover:shadow-sm transition-all p-3.5 xl:p-3 2xl:p-3.5 h-[106px] xl:h-full min-h-[96px]" 
          onClick={() => navigate('/contratos')}
        >
          <div className="absolute top-0 right-0 w-28 h-28 bg-purple-500/10 blur-2xl -mr-8 -mt-8 pointer-events-none"></div>
          
          <div className="flex items-center justify-between space-y-0 relative z-10 gap-1">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold truncate">Contratos</span>
            <div className="w-7 h-7 rounded-lg bg-purple-500/15 flex items-center justify-center text-purple-500 shrink-0">
              <FileSignature className="h-3.5 w-3.5" />
            </div>
          </div>

          <div className="relative z-10">
            <div className="text-2xl 2xl:text-3xl font-black tracking-tight text-foreground leading-none">{contractsCount}</div>
            <p className="text-[10px] text-muted-foreground mt-1 truncate">Contratos vigentes</p>
          </div>
        </Card>
      )}

      <Card 
        className="relative overflow-hidden flex flex-col justify-between cursor-pointer hover:border-amber-500 hover:shadow-sm transition-all p-3.5 xl:p-3 2xl:p-3.5 h-[106px] xl:h-full min-h-[96px]" 
        onClick={() => navigate('/lembretes')}
      >
        <div className="absolute top-0 right-0 w-28 h-28 bg-amber-500/10 blur-2xl -mr-8 -mt-8 pointer-events-none"></div>
        
        <div className="flex items-center justify-between space-y-0 relative z-10 gap-1">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold truncate">Lembretes</span>
          <div className="w-7 h-7 rounded-lg bg-amber-500/15 flex items-center justify-center text-amber-500 shrink-0">
            <BellRing className="h-3.5 w-3.5" />
          </div>
        </div>

        <div className="relative z-10">
          <div className="text-2xl 2xl:text-3xl font-black tracking-tight text-foreground leading-none">{remindersCount}</div>
          <p className="text-[10px] text-muted-foreground mt-1 truncate">Lembretes ativos</p>
        </div>
      </Card>

      {checkPermission('knowledge', 'view') && (
        <Card 
          className="relative overflow-hidden flex flex-col justify-between cursor-pointer hover:border-emerald-500 hover:shadow-sm transition-all p-3.5 xl:p-3 2xl:p-3.5 h-[106px] xl:h-full min-h-[96px]" 
          onClick={() => navigate('/conhecimento')}
        >
          <div className="absolute top-0 right-0 w-28 h-28 bg-emerald-500/10 blur-2xl -mr-8 -mt-8 pointer-events-none"></div>
          
          <div className="flex items-center justify-between space-y-0 relative z-10 gap-1">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold truncate">Artigos</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-500/15 flex items-center justify-center text-emerald-500 shrink-0">
              <FileText className="h-3.5 w-3.5" />
            </div>
          </div>

          <div className="relative z-10">
            <div className="text-2xl 2xl:text-3xl font-black tracking-tight text-foreground leading-none">{articlesCount}</div>
            <p className="text-[10px] text-muted-foreground mt-1 truncate">Base de conhecimento</p>
          </div>
        </Card>
      )}
    </div>
  );
}
