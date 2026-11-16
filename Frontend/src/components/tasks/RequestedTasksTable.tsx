import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { TaskRequest, Task, TaskPrioritySla } from '@/types';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ChevronDown, ChevronRight, CheckCircle, Edit, Trash2, MoreVertical, Copy, Paperclip, Eye, Check, Filter, Search, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import RequestDetailsModal from './RequestDetailsModal';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getAvatarUrl, getAvatarColor, cn } from '@/lib/utils';
import { copyToClipboard } from '@/lib/clipboard';

interface RequestedTasksTableProps {
  requests: TaskRequest[];
  onConfirmTask: (taskId: string) => void;
  onConfirmRequestAll: (requestId: string) => void;
  onEdit?: (request: TaskRequest) => void;
  onDelete?: (requestId: string) => void;
}

export default function RequestedTasksTable({ requests, onConfirmTask, onConfirmRequestAll, onEdit, onDelete }: RequestedTasksTableProps) {
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<TaskRequest | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Filters State
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [assigneeFilter, setAssigneeFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const toggleRow = (id: string) => {
    setExpandedRows(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const { data: taskPriorities = [] } = useQuery<TaskPrioritySla[]>({
    queryKey: ['taskPriorities'],
    queryFn: async () => {
      const res = await api.get('/task-priorities');
      return res.data;
    }
  });

  const handleCopyId = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const ok = await copyToClipboard(id);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'TODO': return <Badge variant="secondary">A Fazer</Badge>;
      case 'IN_PROGRESS': return <Badge className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20">Em Progresso</Badge>;
      case 'AWAITING_CONFIRMATION': return <Badge className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 gap-1 font-semibold"><AlertCircle className="w-3 h-3" /> Aguardando Aprovação</Badge>;
      case 'DONE': return <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20">Aprovado</Badge>;
      case 'ARCHIVED': return <Badge className="bg-green-500/10 text-green-500 border-green-500/20">Concluído</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getPriorityBadge = (priority?: TaskPrioritySla) => {
    return <span className="font-medium text-xs" style={{ color: priority?.color || '#64748b' }}>{priority?.name || 'Geral'}</span>;
  };

  const hasAwaitingTask = (tasks: Task[]) => {
    if (!tasks || tasks.length === 0) return false;
    return tasks.some(t => t.status === 'AWAITING_CONFIRMATION');
  };

  const getGroupStatus = (request: TaskRequest) => {
    if (request.groupCompletedAt) {
      return <Badge className="bg-green-500/10 text-green-500 border-green-500/20">Concluído</Badge>;
    }
    const tasks = request.tasks || [];
    if (tasks.length === 0) return <Badge variant="outline">Sem responsáveis</Badge>;
    if (hasAwaitingTask(tasks)) {
      return (
        <Badge className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 font-semibold gap-1.5 shadow-2xs">
          <AlertCircle className="w-3.5 h-3.5" />
          Aguardando Aprovação
        </Badge>
      );
    }
    return <Badge className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20">Em Andamento</Badge>;
  };

  // Helper to get global status string for filtering
  const getGroupStatusString = (request: TaskRequest) => {
    if (request.groupCompletedAt) return 'CONCLUIDO';
    const tasks = request.tasks || [];
    if (tasks.length === 0) return 'SEM_RESPONSAVEL';
    if (hasAwaitingTask(tasks)) return 'AGUARDANDO';
    return 'EM_ANDAMENTO';
  };

  // Unique assignees for filter
  const allAssignees = Array.from(new Set(
    requests.flatMap(r => r.tasks?.map(t => t.assignee?.id).filter(Boolean) as string[])
  )).map(id => {
    const task = requests.flatMap(r => r.tasks || []).find(t => t.assignee?.id === id);
    return task?.assignee;
  });

  // Filtered requests
  const filteredRequests = requests.filter(request => {
    // 1. Search (Title / Description)
    const term = search.toLowerCase();
    const matchSearch = request.title.toLowerCase().includes(term) || (request.description || '').toLowerCase().includes(term);
    if (!matchSearch) return false;

    // 2. Priority
    if (priorityFilter !== 'ALL' && request.priorityId !== priorityFilter) return false;

    // 3. Status Global
    if (statusFilter !== 'ALL' && getGroupStatusString(request) !== statusFilter) return false;

    // 4. Assignee
    if (assigneeFilter !== 'ALL') {
      const hasAssignee = request.tasks?.some(t => t.assignee?.id === assigneeFilter);
      if (!hasAssignee) return false;
    }

    // 5. Date Range
    if (startDate) {
      if (new Date(request.requestedAt) < new Date(startDate)) return false;
    }
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      if (new Date(request.requestedAt) > end) return false;
    }

    return true;
  });

  // Sort filtered requests: Awaiting first, then In Progress, then Completed
  const sortedRequests = [...filteredRequests].sort((a, b) => {
    const getScore = (req: TaskRequest) => {
      if (req.groupCompletedAt) return 3; // Concluído (Menor prioridade)
      if (req.tasks?.some(t => t.status === 'AWAITING_CONFIRMATION')) return 1; // Aguardando Aprovação (Maior prioridade)
      return 2; // Em andamento ou sem responsável
    };

    const scoreA = getScore(a);
    const scoreB = getScore(b);
    
    if (scoreA !== scoreB) {
      return scoreA - scoreB;
    }
    
    return new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime();
  });

  // Pagination Logic
  const totalPages = Math.ceil(sortedRequests.length / pageSize);
  const startIndex = (currentPage - 1) * pageSize;
  const paginatedRequests = sortedRequests.slice(startIndex, startIndex + pageSize);

  // Reset page when filters change
  React.useEffect(() => {
    setCurrentPage(1);
  }, [search, priorityFilter, statusFilter, assigneeFilter, startDate, endDate, pageSize]);

  return (
    <div className="space-y-4 w-full">
      {/* Filtros */}
      <div className="flex flex-col gap-3 bg-card p-3 rounded-lg border">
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
            <Select value={assigneeFilter} onValueChange={setAssigneeFilter}>
          <SelectTrigger className="flex-[1.5] min-w-[180px] h-9 text-xs">
            <SelectValue placeholder="Responsável" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todos os Responsáveis</SelectItem>
            {allAssignees.map(user => user && (
              <SelectItem key={user.id} value={user.id}>{user.name}</SelectItem>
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
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="flex-1 min-w-[140px] h-9 text-xs">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todos os Status</SelectItem>
            <SelectItem value="EM_ANDAMENTO">Em Andamento</SelectItem>
            <SelectItem value="AGUARDANDO">Aguardando Aprovação</SelectItem>
            <SelectItem value="CONCLUIDO">Concluído</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={startDate}
            onChange={e => setStartDate(e.target.value)}
            className="w-[135px] h-9 text-xs"
            title="Data Inicial"
          />
          <Input
            type="date"
            value={endDate}
            onChange={e => setEndDate(e.target.value)}
            className="w-[135px] h-9 text-xs"
            title="Data Final"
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
              <TableHead className="w-[40px]"></TableHead>
              <TableHead className="w-[300px]">Título</TableHead>
              <TableHead className="w-[120px] hidden md:table-cell">Prioridade</TableHead>
              <TableHead className="w-[160px] hidden sm:table-cell">Status Global</TableHead>
              <TableHead className="w-[120px] hidden lg:table-cell">Criação</TableHead>
              <TableHead className="w-[140px] hidden xl:table-cell">Conclusão</TableHead>
              <TableHead className="w-[80px] text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedRequests.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  Nenhuma solicitação encontrada para os filtros atuais.
                </TableCell>
              </TableRow>
            ) : (
              paginatedRequests.map((request) => {
                const isAwaiting = hasAwaitingTask(request.tasks || []) && !request.groupCompletedAt;
                return (
                <React.Fragment key={request.id}>
                  {/* Main Row */}
                  <TableRow 
                    className={cn(
                      "cursor-pointer hover:bg-muted/50 transition-colors",
                      isAwaiting && "bg-amber-500/[0.06] hover:bg-amber-500/[0.1] border-l-4 border-l-amber-500"
                    )} 
                    onClick={() => toggleRow(request.id)}
                  >
                    <TableCell>
                      <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                        {expandedRows[request.id] ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      </Button>
                    </TableCell>
                    <TableCell className="font-medium">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span>{request.title}</span>
                          {isAwaiting && (
                            <Badge className="bg-amber-500 hover:bg-amber-600 text-white font-bold text-[10px] gap-1 px-2 py-0.5 animate-pulse shadow-2xs">
                              <AlertCircle className="w-3 h-3" />
                              Aprovação Pendente
                            </Badge>
                          )}
                          {request.attachments && request.attachments.length > 0 && (
                            <TooltipProvider>
                              <Tooltip delayDuration={300}>
                                <TooltipTrigger asChild>
                                  <Badge variant="outline" className="text-[10px] gap-1 cursor-help px-1.5 py-0">
                                    <Paperclip className="w-3 h-3" />
                                    {request.attachments.length}
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent className="bg-white dark:bg-zinc-800 text-foreground z-50 border shadow-md p-2 rounded-md">
                                  <ul className="text-xs list-disc list-inside">
                                    {request.attachments.map(att => (
                                      <li key={att.id}>{att.fileName}</li>
                                    ))}
                                  </ul>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}
                        </div>

                        <div className="flex items-center gap-1 text-[10px] text-muted-foreground/70">
                          <span title={request.id}>ID: {request.id.substring(0, 8)}...</span>
                          <button onClick={(e) => handleCopyId(request.id, e)} className="hover:text-primary transition-colors">
                            {copiedId === request.id ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
                          </button>
                        </div>
                        <p className="text-xs text-muted-foreground font-normal line-clamp-1">{request.description}</p>
                      </div>
                    </TableCell>

                    <TableCell className="hidden md:table-cell">{getPriorityBadge(request.priority)}</TableCell>
                    <TableCell className="hidden sm:table-cell">{getGroupStatus(request)}</TableCell>
                    <TableCell className="text-muted-foreground hidden lg:table-cell text-xs">
                      {format(parseISO(request.requestedAt), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                    </TableCell>
                    <TableCell className="text-muted-foreground hidden xl:table-cell text-xs">
                      {request.groupCompletedAt ? format(parseISO(request.groupCompletedAt), "dd/MM/yyyy HH:mm", { locale: ptBR }) : '-'}
                    </TableCell>

                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2" onClick={e => e.stopPropagation()}>
                        {isAwaiting && (
                          <Button
                            size="sm"
                            className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-medium gap-1 px-2.5 shadow-2xs"
                            onClick={(e) => {
                              e.stopPropagation();
                              onConfirmRequestAll(request.id);
                            }}
                            title="Aprovar conclusão de todas as tarefas desta solicitação"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            Aprovar
                          </Button>
                        )}

                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="bg-card">
                            <DropdownMenuItem 
                              onClick={() => {
                                setSelectedRequest(request);
                                setIsModalOpen(true);
                              }} 
                              className="cursor-pointer"
                            >
                              <Eye className="w-4 h-4 mr-2" />
                              Detalhes
                            </DropdownMenuItem>
                            {!request.groupCompletedAt && (
                              <>
                                {onEdit && (
                                  <DropdownMenuItem onClick={() => onEdit(request)} className="cursor-pointer">
                                    <Edit className="w-4 h-4 mr-2" />
                                    Editar Grupo
                                  </DropdownMenuItem>
                                )}
                                {onDelete && (
                                  <DropdownMenuItem onClick={() => onDelete(request.id)} className="cursor-pointer text-red-500 focus:text-red-500">
                                    <Trash2 className="w-4 h-4 mr-2" />
                                    Excluir Demanda
                                  </DropdownMenuItem>
                                )}
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>

                  {/* Expanded Sub-table */}
                  {expandedRows[request.id] && request.tasks && (
                    <TableRow className="bg-muted/10 border-b">
                      <TableCell colSpan={7} className="p-0">
                        <div className="pl-[50px] pr-4 py-3">
                          <div className="mx-auto w-full max-w-[850px]">
                            <h5 className="text-xs font-semibold uppercase text-muted-foreground mb-2">Trabalhos Individuais</h5>
                            <div className="rounded border bg-background overflow-hidden">
                              <Table>
                              <TableHeader className="bg-muted/30">
                                <TableRow>
                                  <TableHead className="h-8 text-xs w-[250px]">Responsável</TableHead>
                                  <TableHead className="h-8 text-xs w-[200px]">Status</TableHead>
                                  <TableHead className="h-8 text-xs w-[150px]">Atualização</TableHead>
                                  <TableHead className="h-8 text-xs w-[150px]">Conclusão</TableHead>
                                  <TableHead className="h-8 text-xs w-[100px] text-right">Ação</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {request.tasks.map(task => {
                                  const taskIsAwaiting = task.status === 'AWAITING_CONFIRMATION';
                                  return (
                                    <TableRow key={task.id} className={taskIsAwaiting ? "bg-amber-500/[0.04]" : undefined}>
                                      <TableCell className="py-2">
                                        <div className="flex items-center gap-2">
                                          <Avatar className="w-5 h-5 shrink-0">
                                            <AvatarImage src={getAvatarUrl(task.assignee?.avatar)} className="object-cover" />
                                            <AvatarFallback className={`${getAvatarColor(task.assignee?.name || '')} text-white text-[8px]`}>
                                              {task.assignee?.name?.charAt(0).toUpperCase() || 'U'}
                                            </AvatarFallback>
                                          </Avatar>
                                          <span className="text-xs">{task.assignee?.name}</span>
                                        </div>
                                      </TableCell>
                                      <TableCell className="py-2">{getStatusBadge(task.status)}</TableCell>
                                      <TableCell className="py-2 text-muted-foreground text-xs">
                                        {task.statusUpdatedAt ? format(parseISO(task.statusUpdatedAt), "dd MMM, HH:mm", { locale: ptBR }) : '-'}
                                      </TableCell>
                                      <TableCell className="py-2 text-muted-foreground text-xs">
                                        {task.completedAt ? format(parseISO(task.completedAt), "dd MMM, HH:mm", { locale: ptBR }) : '-'}
                                      </TableCell>
                                      <TableCell className="py-2 text-right">
                                        {taskIsAwaiting && (
                                          <Button 
                                            size="sm" 
                                            className="h-6 text-[11px] bg-emerald-600 hover:bg-emerald-700 text-white font-medium gap-1 px-2 shadow-2xs" 
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              onConfirmTask(task.id);
                                            }}
                                          >
                                            <CheckCircle className="w-3 h-3 mr-1" /> Aprovar
                                          </Button>
                                        )}
                                      </TableCell>
                                    </TableRow>
                                  );
                                })}
                                {request.tasks.length === 0 && (
                                  <TableRow>
                                    <TableCell colSpan={5} className="text-center text-xs text-muted-foreground py-4">
                                      Nenhum responsável atribuído.
                                    </TableCell>
                                  </TableRow>
                                )}
                              </TableBody>
                            </Table>
                          </div>
                          
                          {(request.tasks?.filter(t => t.status === 'AWAITING_CONFIRMATION').length || 0) > 1 && !request.groupCompletedAt && (
                            <div className="mt-4 flex justify-center">
                              <Button size="sm" className="bg-green-600 hover:bg-green-700" onClick={() => onConfirmRequestAll(request.id)}>
                                <CheckCircle className="w-4 h-4 mr-2" />
                                Aprovar Tudo
                              </Button>
                            </div>
                          )}

                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </React.Fragment>
                );
              })
            )}
          </TableBody>
        </Table>
        </CardContent>
      </Card>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between bg-card px-4 py-3 rounded-lg border">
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

      <RequestDetailsModal 
        request={selectedRequest} 
        open={isModalOpen} 
        onOpenChange={setIsModalOpen} 
      />
    </div>
  );
}
