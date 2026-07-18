import { Task } from '@/types';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface HistoryTasksTableProps {
  tasks: Task[];
}

export default function HistoryTasksTable({ tasks }: HistoryTasksTableProps) {
  const getPriorityBadge = (priority: string) => {
    switch(priority) {
      case 'URGENT': return <span className="text-red-500 font-medium text-xs">Urgente</span>;
      case 'HIGH': return <span className="text-orange-500 font-medium text-xs">Alta</span>;
      case 'MEDIUM': return <span className="text-yellow-500 font-medium text-xs">Média</span>;
      case 'LOW': return <span className="text-blue-500 font-medium text-xs">Baixa</span>;
      default: return <span className="text-muted-foreground text-xs">{priority}</span>;
    }
  };

  return (
    <div className="rounded-md border bg-card overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[250px]">Título</TableHead>
            <TableHead>Solicitante</TableHead>
            <TableHead>Prioridade</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Criação</TableHead>
            <TableHead>Conclusão</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {tasks.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                Você não possui histórico de tarefas.
              </TableCell>
            </TableRow>
          ) : (
            tasks.map((task) => (
              <TableRow key={task.id}>
                <TableCell className="font-medium">
                  {task.request?.title}
                  <p className="text-xs text-muted-foreground font-normal line-clamp-1 mt-1">{task.request?.description}</p>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-[10px] font-bold text-primary">
                      {task.request?.requester?.name?.charAt(0).toUpperCase()}
                    </div>
                    <span className="text-sm truncate max-w-[100px]">{task.request?.requester?.name}</span>
                  </div>
                </TableCell>
                <TableCell>{getPriorityBadge(task.request?.priority || 'MEDIUM')}</TableCell>
                <TableCell>
                  <Badge className="bg-green-500/10 text-green-500 border-green-500/20">Concluído</Badge>
                </TableCell>
                <TableCell className="text-muted-foreground text-xs">
                  {task.request?.requestedAt ? format(parseISO(task.request.requestedAt), "dd MMM, HH:mm", { locale: ptBR }) : '-'}
                </TableCell>
                <TableCell className="text-muted-foreground text-xs">
                  {task.completedAt ? format(parseISO(task.completedAt), "dd MMM, HH:mm", { locale: ptBR }) : '-'}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
