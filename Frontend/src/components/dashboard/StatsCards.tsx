import { useNavigate } from 'react-router-dom';
import { CheckSquare, BellRing, FileText, PackageSearch, FileSignature } from 'lucide-react';
import { Card } from "@/components/ui/card";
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
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 xl:flex xl:flex-col gap-3 order-2 xl:order-3 w-full xl:w-[185px]">
      {checkPermission('inventory', 'view') && (
        <Card 
          className="flex flex-col justify-between cursor-pointer hover:border-primary/50 hover:bg-muted/20 transition-colors p-4 h-[110px] xl:h-[128px] shrink-0 w-full" 
          onClick={() => navigate('/inventario')}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground truncate">Inventário</span>
            <PackageSearch className="h-4 w-4 text-muted-foreground shrink-0" />
          </div>
          
          <div>
            <div className="text-2xl font-semibold tracking-tight text-foreground leading-none tabular-nums">{inventoryCount}</div>
            <p className="text-[11px] text-muted-foreground mt-1.5 truncate">Equipamentos ativos</p>
          </div>
        </Card>
      )}

      {checkPermission('tasks', 'view') && (
        <Card 
          className={cn(
            "flex flex-col justify-between cursor-pointer transition-colors p-4 h-[110px] xl:h-[128px] shrink-0 w-full",
            tasksCount > 0 ? "border-primary/50 bg-primary/[0.03] hover:bg-primary/[0.06]" : "hover:border-primary/50 hover:bg-muted/20"
          )} 
          onClick={() => navigate('/tarefas')}
        >
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-xs font-medium text-muted-foreground truncate">Tarefas</span>
              {tasksCount > 0 && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-primary/15 text-primary shrink-0">
                  Atribuídas
                </span>
              )}
            </div>
            <div className="relative flex items-center justify-center shrink-0">
              <CheckSquare className={cn("h-4 w-4", tasksCount > 0 ? "text-primary" : "text-muted-foreground")} />
              {tasksCount > 0 && (
                <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-rose-500" />
              )}
            </div>
          </div>

          <div>
            <div className="flex items-baseline gap-1.5 leading-none">
              <div className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">{tasksCount}</div>
              {tasksCount > 0 && (
                <span className="text-[11px] font-medium text-primary">para você</span>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1.5 truncate">Na fila de atendimento</p>
          </div>
        </Card>
      )}

      {checkPermission('contracts', 'view') && (
        <Card 
          className="flex flex-col justify-between cursor-pointer hover:border-primary/50 hover:bg-muted/20 transition-colors p-4 h-[110px] xl:h-[128px] shrink-0 w-full" 
          onClick={() => navigate('/contratos')}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground truncate">Contratos</span>
            <FileSignature className="h-4 w-4 text-muted-foreground shrink-0" />
          </div>

          <div>
            <div className="text-2xl font-semibold tracking-tight text-foreground leading-none tabular-nums">{contractsCount}</div>
            <p className="text-[11px] text-muted-foreground mt-1.5 truncate">Contratos vigentes</p>
          </div>
        </Card>
      )}

      {checkPermission('reminders', 'view') && (
        <Card 
          className="flex flex-col justify-between cursor-pointer hover:border-primary/50 hover:bg-muted/20 transition-colors p-4 h-[110px] xl:h-[128px] shrink-0 w-full" 
          onClick={() => navigate('/lembretes')}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground truncate">Lembretes</span>
            <BellRing className="h-4 w-4 text-muted-foreground shrink-0" />
          </div>

          <div>
            <div className="text-2xl font-semibold tracking-tight text-foreground leading-none tabular-nums">{remindersCount}</div>
            <p className="text-[11px] text-muted-foreground mt-1.5 truncate">Lembretes ativos</p>
          </div>
        </Card>
      )}

      {checkPermission('knowledge', 'view') && (
        <Card 
          className="flex flex-col justify-between cursor-pointer hover:border-primary/50 hover:bg-muted/20 transition-colors p-4 h-[110px] xl:h-[128px] shrink-0 w-full" 
          onClick={() => navigate('/conhecimento')}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground truncate">Artigos</span>
            <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
          </div>

          <div>
            <div className="text-2xl font-semibold tracking-tight text-foreground leading-none tabular-nums">{articlesCount}</div>
            <p className="text-[11px] text-muted-foreground mt-1.5 truncate">Base de conhecimento</p>
          </div>
        </Card>
      )}
    </div>
  );
}
