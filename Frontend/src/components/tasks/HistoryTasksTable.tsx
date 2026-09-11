import React, { useState } from 'react';
import { Filter, Search } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Task, TaskPrioritySla } from '@/types';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import TaskDetailsModal from './TaskDetailsModal';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getAvatarUrl, getAvatarColor } from '@/lib/utils';

interface HistoryTasksTableProps {
  tasks: Task[];
}

export default function HistoryTasksTable({ tasks }: HistoryTasksTableProps) {
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [requesterFilter, setRequesterFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  // Extract unique requesters
  const allRequesters = Array.from(new Set(
    tasks.map(t => t.request?.requester?.id).filter(Boolean) as string[]
  )).map(id => tasks.find(t => t.request?.requester?.id === id)?.request?.requester);

  // Filter tasks
  const filteredTasks = tasks.filter(task => {
    // 1. Search
    const term = search.toLowerCase();
    const matchSearch = (task.request?.title || '').toLowerCase().includes(term) || (task.request?.description || '').toLowerCase().includes(term);
    if (!matchSearch) return false;

    // 2. Priority
    if (priorityFilter !== 'ALL' && task.request?.priorityId !== priorityFilter) return false;

    // 3. Requester
    if (requesterFilter !== 'ALL' && task.request?.requester?.id !== requesterFilter) return false;

    // 4. Date Range (Completed At)
    if (startDate && task.completedAt) {
      if (new Date(task.completedAt) < new Date(startDate)) return false;
    }
    if (endDate && task.completedAt) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      if (new Date(task.completedAt) > end) return false;
    }

    return true;
  });

  const { data: taskPriorities = [] } = useQuery<TaskPrioritySla[]>({
    queryKey: ['taskPriorities'],
    queryFn: async () => {
      const res = await api.get('/task-priorities');
      return res.data;
    }
  });

  // Pagination Logic
  const totalPages = Math.ceil(filteredTasks.length / pageSize);
  const startIndex = (currentPage - 1) * pageSize;
  const paginatedTasks = filteredTasks.slice(startIndex, startIndex + pageSize);

  // Reset page when filters change
  React.useEffect(() => {
    setCurrentPage(1);
  }, [search, priorityFilter, requesterFilter, startDate, endDate, pageSize]);

  const getPriorityBadge = (priority?: TaskPrioritySla) => {
    return <span className="font-medium text-xs" style={{ color: priority?.color || '#64748b' }}>{priority?.name || 'Geral'}</span>;
  };

  return (
    <div className="space-y-4 w-full">
      {/* Filtros */}
      <div className="flex flex-col gap-3 bg-card shadow-sm p-3 rounded-lg border">
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar título ou descrição..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 w-full h-9 text-xs"
            />
          </div>
          <Button 
            variant="outline" 
            size="sm" 
            className="h-9 text-xs flex items-center gap-2 shrink-0"
            onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
          >
            <Filter className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Filtros Avançados</span>
          </Button>
        </div>

        {showAdvancedFilters && (
          <div className="flex flex-wrap items-center gap-3 animate-in slide-in-from-top-2 pt-1">
            <Select value={requesterFilter} onValueChange={setRequesterFilter}>
          <SelectTrigger className="flex-[1.5] min-w-[180px] h-9 text-xs">
            <SelectValue placeholder="Solicitante" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todos os Solicitantes</SelectItem>
            {allRequesters.map(req => req && (
              <SelectItem key={req.id} value={req.id}>{req.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="flex-1 min-w-[140px] h-9 text-xs">
            <SelectValue placeholder="Prioridade" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todas Prioridades</SelectItem>
            {taskPriorities.map(p => (
              <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={startDate}
            onChange={e => setStartDate(e.target.value)}
            className="w-[135px] h-9 text-xs"
            title="Conclusão - Início"
          />
          <Input
            type="date"
            value={endDate}
            onChange={e => setEndDate(e.target.value)}
            className="w-[135px] h-9 text-xs"
            title="Conclusão - Fim"
          />
        </div>
      </div>
        )}
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[250px]">Título</TableHead>
              <TableHead className="w-[200px] hidden md:table-cell">Solicitante</TableHead>
              <TableHead className="w-[120px] hidden sm:table-cell">Prioridade</TableHead>
              <TableHead className="w-[120px]">Status</TableHead>
              <TableHead className="w-[120px] hidden lg:table-cell">Criação</TableHead>
              <TableHead className="w-[120px] hidden xl:table-cell">Conclusão</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedTasks.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                  Nenhuma tarefa concluída encontrada para estes filtros.
                </TableCell>
              </TableRow>
            ) : (
              paginatedTasks.map((task) => (
                <TableRow 
                  key={task.id} 
                  className="cursor-pointer hover:bg-muted/50 transition-colors"
                  onClick={() => {
                    setSelectedTask(task);
                    setIsModalOpen(true);
                  }}
                >
                  <TableCell className="font-medium">
                    {task.request?.title}
                    <p className="text-xs text-muted-foreground font-normal line-clamp-1 mt-1">{task.request?.description}</p>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <div className="flex items-center gap-2">
                      <Avatar className="w-6 h-6 shrink-0 border border-border">
                        <AvatarImage src={getAvatarUrl(task.request?.requester?.avatar)} className="object-cover" />
                        <AvatarFallback className={`${getAvatarColor(task.request?.requester?.name || '')} text-white text-[9px]`}>
                          {task.request?.requester?.name?.charAt(0).toUpperCase() || 'U'}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-sm truncate max-w-[150px]">{task.request?.requester?.name}</span>
                    </div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">{getPriorityBadge(task.request?.priority)}</TableCell>
                  <TableCell>
                    <Badge className="bg-green-500/10 text-green-500 border-green-500/20">Concluído</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground text-xs hidden lg:table-cell">
                    {format(parseISO(task.request?.requestedAt || task.statusUpdatedAt), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                  </TableCell>
                  <TableCell className="text-muted-foreground text-xs hidden xl:table-cell">
                    {task.completedAt ? format(parseISO(task.completedAt), "dd/MM/yyyy HH:mm", { locale: ptBR }) : '-'}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        </CardContent>
      </Card>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between bg-card shadow-sm px-4 py-3 rounded-lg border">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>Mostrar</span>
            <Select value={pageSize.toString()} onValueChange={(v) => setPageSize(Number(v))}>
              <SelectTrigger className="h-7 w-[70px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="5">5</SelectItem>
                <SelectItem value="10">10</SelectItem>
                <SelectItem value="20">20</SelectItem>
                <SelectItem value="50">50</SelectItem>
              </SelectContent>
            </Select>
            <span>por página</span>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-muted-foreground">
              Página {currentPage} de {totalPages}
            </span>
            <div className="flex items-center gap-1">
              <Button 
                variant="outline" 
                size="sm" 
                className="h-7 px-2" 
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              >
                Anterior
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                className="h-7 px-2" 
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              >
                Próxima
              </Button>
            </div>
          </div>
        </div>
      )}

      <TaskDetailsModal 
        task={selectedTask} 
        open={isModalOpen} 
        onOpenChange={setIsModalOpen} 
      />
    </div>
  );
}
