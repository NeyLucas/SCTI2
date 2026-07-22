import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Task } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Paperclip, Clock, MessageSquare, AlertCircle } from 'lucide-react';
import { formatDistanceToNow, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface TaskCardProps {
  task: Task;
  isOverlay?: boolean;
  onClick?: () => void;
  key?: string | number;
}

export default function TaskCard({ task, isOverlay, onClick }: TaskCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id });

  const request = task.request;
  if (!request) return null;

  const style = isOverlay ? {} : {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const getPriorityColor = (priority: string) => {
    switch(priority) {
      case 'URGENT': return 'border-red-500/50 bg-red-500/10 text-red-500';
      case 'HIGH': return 'border-orange-500/50 bg-orange-500/10 text-orange-500';
      case 'MEDIUM': return 'border-yellow-500/50 bg-yellow-500/10 text-yellow-500';
      case 'LOW': return 'border-blue-500/50 bg-blue-500/10 text-blue-500';
      default: return 'border-border bg-background';
    }
  };

  const getPriorityLabel = (priority: string) => {
    switch(priority) {
      case 'URGENT': return 'Urgente (SLA 2h)';
      case 'HIGH': return 'Alta (SLA 4h)';
      case 'MEDIUM': return 'Média (SLA 12h)';
      case 'LOW': return 'Baixa (SLA 24h)';
      default: return priority;
    }
  };

  return (
    <div
      ref={isOverlay ? undefined : setNodeRef}
      style={style}
      {...(isOverlay ? {} : attributes)}
      {...(isOverlay ? {} : listeners)}
      onClick={onClick}
      className={`group relative p-4 rounded-xl border bg-card text-card-foreground shadow-sm transition-all ${
        isOverlay ? 'cursor-grabbing ring-2 ring-primary scale-105 shadow-xl rotate-2' : 'cursor-grab hover:shadow-md active:cursor-grabbing'
      } ${!isOverlay && isDragging ? 'opacity-30' : 'opacity-100'}`}
    >
      <div className="flex justify-between items-start mb-2">
        <div className="flex flex-col gap-1 items-start">
          <Badge variant="outline" className={`text-[10px] font-semibold px-2 py-0 border ${getPriorityColor(request.priority)}`}>
            {getPriorityLabel(request.priority)}
          </Badge>
          {task.status === 'DONE' && (
            <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[9px] px-1.5 py-0">Confirmado - Aguardando grupo</Badge>
          )}
        </div>
        {request.priority === 'URGENT' && (
          <AlertCircle className="w-4 h-4 text-red-500 animate-pulse" />
        )}
      </div>

      <h4 className="text-sm font-medium leading-tight mb-1 group-hover:text-primary transition-colors">
        {request.title}
      </h4>
      
      {request.description && (
        <p className="text-xs text-muted-foreground line-clamp-2 mb-3">
          {request.description}
        </p>
      )}

      {request.editedAt && (
        <div className="text-[10px] text-muted-foreground/70 italic mb-2">
          Editado {formatDistanceToNow(parseISO(request.editedAt), { addSuffix: true, locale: ptBR })}
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-muted-foreground mt-3">
        <div className="flex items-center space-x-3">
          {request.attachments && request.attachments.length > 0 && (
            <div className="flex items-center gap-1">
              <Paperclip className="w-3 h-3" />
              <span>{request.attachments.length}</span>
            </div>
          )}
          <div className="flex items-center gap-1">
            <Clock className="w-3 h-3" />
            <span>{formatDistanceToNow(parseISO(request.requestedAt), { addSuffix: true, locale: ptBR })}</span>
          </div>
        </div>

        <div className="w-6 h-6 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-[10px] font-bold text-primary" title={request.requester?.name}>
          {request.requester?.name?.charAt(0).toUpperCase()}
        </div>
      </div>
    </div>
  );
}
