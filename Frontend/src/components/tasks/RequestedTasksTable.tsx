import React, { useState } from 'react';
import { TaskRequest, Task } from '@/types';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Paperclip, CheckCircle, MoreVertical, Edit, Trash2, ChevronDown, ChevronRight, Copy, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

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

  const toggleRow = (id: string) => {
    setExpandedRows(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyId = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getStatusBadge = (status: string) => {
    switch(status) {
      case 'TODO': return <Badge variant="secondary">A Fazer</Badge>;
      case 'IN_PROGRESS': return <Badge className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20">Em Progresso</Badge>;
      case 'AWAITING_CONFIRMATION': return <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20">Aguardando Confirmação</Badge>;
      case 'ARCHIVED': return <Badge className="bg-green-500/10 text-green-500 border-green-500/20">Concluído</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch(priority) {
      case 'URGENT': return <span className="text-red-500 font-medium text-xs">Urgente</span>;
      case 'HIGH': return <span className="text-orange-500 font-medium text-xs">Alta</span>;
      case 'MEDIUM': return <span className="text-yellow-500 font-medium text-xs">Média</span>;
      case 'LOW': return <span className="text-blue-500 font-medium text-xs">Baixa</span>;
      default: return <span className="text-muted-foreground text-xs">{priority}</span>;
    }
  };

  const isAllAwaiting = (tasks: Task[]) => {
    if (!tasks || tasks.length === 0) return false;
    // Check if at least one is awaiting and none are TODO or IN_PROGRESS
    // Or simpler: all are either ARCHIVED or AWAITING, and at least one is AWAITING
    const hasAwaiting = tasks.some(t => t.status === 'AWAITING_CONFIRMATION');
    const hasActive = tasks.some(t => t.status === 'TODO' || t.status === 'IN_PROGRESS');
    return hasAwaiting && !hasActive;
  };

  const getGroupStatus = (request: TaskRequest) => {
    if (request.groupCompletedAt) {
      return <Badge className="bg-green-500/10 text-green-500 border-green-500/20">Concluído</Badge>;
    }
    const tasks = request.tasks || [];
    if (tasks.length === 0) return <Badge variant="outline">Sem responsáveis</Badge>;
    if (isAllAwaiting(tasks)) {
      return <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20">Aguardando Aprovação Final</Badge>;
    }
    return <Badge className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20">Em Andamento</Badge>;
  };

  return (
    <div className="rounded-md border bg-card overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[40px]"></TableHead>
            <TableHead className="w-[300px]">Título</TableHead>
            <TableHead>Prioridade</TableHead>
            <TableHead>Status Global</TableHead>
            <TableHead>Criação</TableHead>
            <TableHead>Conclusão (Total)</TableHead>
            <TableHead className="text-right">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {requests.length === 0 ? (
            <TableRow>
              <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                Você não possui tarefas solicitadas no momento.
              </TableCell>
            </TableRow>
          ) : (
            requests.map((request) => (
              <React.Fragment key={request.id}>
                {/* Main Row */}
                <TableRow className="cursor-pointer hover:bg-muted/50" onClick={() => toggleRow(request.id)}>
                  <TableCell>
                    <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                      {expandedRows[request.id] ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </Button>
                  </TableCell>
                  <TableCell className="font-medium">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <span>{request.title}</span>
                        {request.attachments && request.attachments.length > 0 && (
                          <TooltipProvider>
                            <Tooltip delayDuration={300}>
                              <TooltipTrigger asChild>
                                <Badge variant="outline" className="text-[10px] gap-1 cursor-help px-1.5 py-0">
                                  <Paperclip className="w-3 h-3" />
                                  {request.attachments.length}
                                </Badge>
                              </TooltipTrigger>
                              <TooltipContent className="bg-popover text-popover-foreground z-50 border shadow-md">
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
                  
                  <TableCell>{getPriorityBadge(request.priority)}</TableCell>
                  <TableCell>{getGroupStatus(request)}</TableCell>
                  
                  <TableCell className="text-muted-foreground text-xs">
                    {format(parseISO(request.requestedAt), "dd MMM, HH:mm", { locale: ptBR })}
                  </TableCell>
                  <TableCell className="text-muted-foreground text-xs">
                    {request.groupCompletedAt ? format(parseISO(request.groupCompletedAt), "dd MMM, HH:mm", { locale: ptBR }) : '-'}
                  </TableCell>
                  
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2" onClick={e => e.stopPropagation()}>
                      {isAllAwaiting(request.tasks || []) && !request.groupCompletedAt && (
                        <Button size="sm" className="bg-green-600 hover:bg-green-700 h-7 text-xs" onClick={() => onConfirmRequestAll(request.id)}>
                          <CheckCircle className="w-3 h-3 mr-1" />
                          Confirmar Tudo
                        </Button>
                      )}

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                            <MoreVertical className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="bg-card">
                          <DropdownMenuItem onClick={() => onEdit && onEdit(request)} className="cursor-pointer">
                            <Edit className="w-4 h-4 mr-2" />
                            Editar Grupo
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => onDelete && onDelete(request.id)} className="cursor-pointer text-red-500 focus:text-red-500">
                            <Trash2 className="w-4 h-4 mr-2" />
                            Excluir Demanda
                          </DropdownMenuItem>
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
                        <h5 className="text-xs font-semibold uppercase text-muted-foreground mb-2">Trabalhos Individuais</h5>
                        <div className="rounded border bg-background overflow-hidden">
                          <Table>
                            <TableHeader className="bg-muted/30">
                              <TableRow>
                                <TableHead className="h-8 text-xs w-[200px]">Responsável</TableHead>
                                <TableHead className="h-8 text-xs">Status</TableHead>
                                <TableHead className="h-8 text-xs">Atualização</TableHead>
                                <TableHead className="h-8 text-xs">Conclusão</TableHead>
                                <TableHead className="h-8 text-xs text-right">Ação</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {request.tasks.map(task => (
                                <TableRow key={task.id}>
                                  <TableCell className="py-2">
                                    <div className="flex items-center gap-2">
                                      <div className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary">
                                        {task.assignee?.name?.charAt(0).toUpperCase()}
                                      </div>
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
                                    {task.status === 'AWAITING_CONFIRMATION' && (
                                      <Button size="sm" variant="outline" className="h-6 text-[10px] border-green-500 text-green-600 hover:bg-green-50" onClick={() => onConfirmTask(task.id)}>
                                        <CheckCircle className="w-3 h-3 mr-1" /> Aprovar
                                      </Button>
                                    )}
                                  </TableCell>
                                </TableRow>
                              ))}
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
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </React.Fragment>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
