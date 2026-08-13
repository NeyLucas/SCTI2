import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Task } from '@/types';
import { Badge } from '@/components/ui/badge';
import { format, parseISO, formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Paperclip, Calendar, Download, Copy, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface TaskDetailsModalProps {
  task: Task | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function TaskDetailsModal({ task, open, onOpenChange }: TaskDetailsModalProps) {
  const [copied, setCopied] = useState(false);
  
  if (!task || !task.request) return null;

  const request = task.request;

  const getPriorityLabel = (priority: string) => {
    switch(priority) {
      case 'URGENT': return 'Urgente (SLA 2h)';
      case 'HIGH': return 'Alta (SLA 4h)';
      case 'MEDIUM': return 'Média (SLA 12h)';
      case 'LOW': return 'Baixa (SLA 24h)';
      default: return priority;
    }
  };

  const getStatusLabel = (status: string) => {
    switch(status) {
      case 'TODO': return 'A Fazer';
      case 'IN_PROGRESS': return 'Em Progresso';
      case 'AWAITING_CONFIRMATION': return 'Aguardando Aprovação';
      case 'DONE': return 'Aprovado - Aguardando grupo';
      case 'ARCHIVED': return 'Concluído';
      default: return status;
    }
  };

  const handleCopyId = () => {
    navigator.clipboard.writeText(request.id);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // VITE_API_URL costuma ser http://localhost:3000/api
  // A pasta /uploads fica na raiz (http://localhost:3000/uploads)
  const apiBaseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api').replace(/\/api\/?$/, '');

  const getPriorityBadgeClass = (priority: string) => {
    switch(priority) {
      case 'URGENT': return 'border-red-500/50 bg-red-500/10 text-red-500';
      case 'HIGH': return 'border-purple-500/50 bg-purple-500/10 text-purple-600';
      case 'MEDIUM': return 'border-yellow-500/50 bg-yellow-500/10 text-yellow-500';
      case 'LOW': return 'border-blue-500/50 bg-blue-500/10 text-blue-500';
      default: return 'border-border bg-background';
    }
  };

  const getStatusBadgeClass = (status: string) => {
    switch(status) {
      case 'TODO': return 'bg-secondary text-secondary-foreground border-border';
      case 'IN_PROGRESS': return 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20';
      case 'AWAITING_CONFIRMATION': return 'bg-blue-500/10 text-blue-500 border-blue-500/20';
      case 'DONE': return 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20';
      case 'ARCHIVED': return 'bg-green-500/10 text-green-500 border-green-500/20';
      default: return 'border-border bg-background';
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl bg-card border-border text-card-foreground shadow-2xl p-0 overflow-hidden">
        
        <div className="bg-muted/30 px-6 py-4 border-b">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3">
              <Badge variant="outline" className={`font-semibold px-2.5 py-0.5 border ${getPriorityBadgeClass(String(request.priority))}`}>
                {getPriorityLabel(String(request.priority))}
              </Badge>
              <Badge variant="outline" className={`font-medium px-2.5 py-0.5 border ${getStatusBadgeClass(task.status)}`}>
                {getStatusLabel(task.status)}
              </Badge>
            </div>
            
            <div className="flex items-center gap-2 pr-12">
              <span className="text-xs text-muted-foreground font-mono bg-muted/50 px-2 py-1 rounded">
                ID: {request.id.split('-')[0]}
              </span>
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={handleCopyId} title="Copiar ID">
                {copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
              </Button>
            </div>
          </div>
          <DialogHeader>
            <DialogTitle className="text-xl font-bold leading-tight mt-1 text-left">
              {request.title}
            </DialogTitle>
          </DialogHeader>
        </div>

        <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
          <div>
            <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
              <Calendar className="w-4 h-4" /> Detalhes da Solicitação
            </h4>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground block">Solicitante</span>
                <span className="font-medium">{request.requester?.name || 'Desconhecido'}</span>
              </div>
              <div>
                <span className="text-muted-foreground block">Responsável (Você)</span>
                <span className="font-medium">{task.assignee?.name || 'Desconhecido'}</span>
              </div>
              <div>
                <span className="text-muted-foreground block">Criada em</span>
                <span>{format(parseISO(request.requestedAt), "dd 'de' MMMM, HH:mm", { locale: ptBR })}</span>
              </div>
              <div>
                <span className="text-muted-foreground block">Última Atualização (Sua)</span>
                <span>{task.statusUpdatedAt ? formatDistanceToNow(parseISO(task.statusUpdatedAt), { addSuffix: true, locale: ptBR }) : '-'}</span>
              </div>
              {task.completedAt && (
                <div>
                  <span className="text-muted-foreground block">Concluída em</span>
                  <span className="text-green-600 font-medium">{format(parseISO(task.completedAt), "dd 'de' MMMM, HH:mm", { locale: ptBR })}</span>
                </div>
              )}
            </div>
          </div>

          <div>
            <h4 className="text-sm font-semibold mb-2">Descrição</h4>
            <p className="text-sm text-muted-foreground whitespace-pre-wrap bg-muted/10 p-4 rounded-md border">
              {request.description || 'Nenhuma descrição fornecida.'}
            </p>
          </div>

          {request.attachments && request.attachments.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
                <Paperclip className="w-4 h-4" /> Anexos ({request.attachments.length})
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {request.attachments.map(att => (
                  <div key={att.id} className="flex items-center justify-between p-3 border rounded-md bg-card">
                    <span className="text-xs truncate max-w-[200px]" title={att.fileName}>{att.fileName}</span>
                    {!request.groupCompletedAt && (
                      <a href={`${apiBaseUrl}${att.fileUrl}?download=1&filename=${encodeURIComponent(att.fileName)}`} target="_blank" rel="noopener noreferrer">
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                          <Download className="w-4 h-4" />
                        </Button>
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
