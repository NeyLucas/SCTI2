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
      case 'AWAITING_CONFIRMATION': return 'Aguardando Confirmação';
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between mt-2 mr-6">
            <DialogTitle className="text-xl">{request.title}</DialogTitle>
            <div className="flex items-center gap-1 text-xs text-muted-foreground bg-muted px-2 py-1 rounded-md">
              <span title={request.id}>ID: {request.id.substring(0, 8)}...</span>
              <button onClick={handleCopyId} className="ml-1 hover:text-primary transition-colors" title="Copiar ID Completo">
                {copied ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
              </button>
            </div>
          </div>
          <DialogDescription className="flex items-center gap-2 mt-2">
            <Badge variant="outline">{getStatusLabel(task.status)}</Badge>
            <Badge variant="outline" className="text-muted-foreground">{getPriorityLabel(request.priority)}</Badge>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 mt-4">
          <div className="bg-muted/30 p-4 rounded-lg">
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
                    <a href={`${apiBaseUrl}${att.fileUrl}`} target="_blank" rel="noopener noreferrer" download>
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                        <Download className="w-4 h-4" />
                      </Button>
                    </a>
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
