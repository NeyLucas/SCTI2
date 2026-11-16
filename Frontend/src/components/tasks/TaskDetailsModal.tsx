import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Task, TaskPrioritySla } from '@/types';
import { Badge } from '@/components/ui/badge';
import { format, parseISO, formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Paperclip, Download, Copy, Check, Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getAvatarUrl, getAvatarColor, getFileUrl, cn } from '@/lib/utils';
import { copyToClipboard } from '@/lib/clipboard';
import { FilePreviewModal } from '@/components/common/FilePreviewModal';

interface TaskDetailsModalProps {
  task: Task | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function TaskDetailsModal({ task, open, onOpenChange }: TaskDetailsModalProps) {
  const [copied, setCopied] = useState(false);
  const [previewFile, setPreviewFile] = useState<{ url: string; fileName: string; title: string } | null>(null);

  if (!task || !task.request) return null;

  const request = task.request;

  const getPriorityLabel = (priority?: TaskPrioritySla) => {
    return priority?.name || 'Geral';
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'TODO': return 'A Fazer';
      case 'IN_PROGRESS': return 'Em Progresso';
      case 'AWAITING_CONFIRMATION': return 'Aguardando Aprovação';
      case 'DONE': return 'Aprovado';
      case 'ARCHIVED': return 'Concluído';
      default: return status;
    }
  };

  const handleCopyId = async () => {
    const ok = await copyToClipboard(request.id);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const getPriorityColor = (priority?: TaskPrioritySla) => {
    return priority?.color || '#64748b';
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'TODO': return 'bg-secondary text-secondary-foreground border-border';
      case 'IN_PROGRESS': return 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30';
      case 'AWAITING_CONFIRMATION': return 'bg-sky-500/15 text-sky-700 dark:text-sky-400 border-sky-500/30';
      case 'DONE':
      case 'ARCHIVED': return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30';
      default: return 'border-border bg-background';
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-0 gap-0 overflow-hidden">
        <div className="px-5 py-4 border-b border-border bg-card">
          <div className="flex items-center justify-between gap-2 mb-2 pr-8">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="border" style={{ color: getPriorityColor(request.priority), borderColor: getPriorityColor(request.priority) }}>
                {getPriorityLabel(request.priority)}
              </Badge>
              <Badge variant="outline" className={getStatusBadgeClass(task.status)}>
                {getStatusLabel(task.status)}
              </Badge>
            </div>

            <div className="flex items-center gap-1">
              <span className="text-xs text-muted-foreground font-mono bg-muted px-2 py-0.5 rounded">
                #{request.id.split('-')[0]}
              </span>
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={handleCopyId} title="Copiar ID">
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
              </Button>
            </div>
          </div>
          <DialogHeader className="border-b-0 pb-0 pr-0">
            <DialogTitle className="text-base font-semibold leading-snug text-left">
              {request.title}
            </DialogTitle>
          </DialogHeader>
        </div>

        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="p-3 rounded-lg bg-muted/20 border border-border">
              <span className="text-xs font-medium text-muted-foreground block mb-1">Solicitante</span>
              <div className="flex items-center gap-2">
                <Avatar className="w-5 h-5 shrink-0">
                  <AvatarImage src={getAvatarUrl(request.requester?.avatar)} className="object-cover" />
                  <AvatarFallback className={`${getAvatarColor(request.requester?.name || '')} text-white text-[9px]`}>
                    {request.requester?.name?.charAt(0).toUpperCase() || 'U'}
                  </AvatarFallback>
                </Avatar>
                <span className="text-xs font-medium">{request.requester?.name || '-'}</span>
              </div>
            </div>
            <div className="p-3 rounded-lg bg-muted/20 border border-border">
              <span className="text-xs font-medium text-muted-foreground block mb-1">Responsável</span>
              <div className="flex items-center gap-2">
                <Avatar className="w-5 h-5 shrink-0">
                  <AvatarImage src={getAvatarUrl(task.assignee?.avatar)} className="object-cover" />
                  <AvatarFallback className={`${getAvatarColor(task.assignee?.name || '')} text-white text-[9px]`}>
                    {task.assignee?.name?.charAt(0).toUpperCase() || 'U'}
                  </AvatarFallback>
                </Avatar>
                <span className="text-xs font-medium">{task.assignee?.name || '-'}</span>
              </div>
            </div>
            <div className="p-3 rounded-lg bg-muted/20 border border-border">
              <span className="text-xs font-medium text-muted-foreground block mb-0.5">Criada em</span>
              <span className="text-xs font-medium tabular-nums">
                {format(parseISO(request.requestedAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-muted/20 border border-border">
              <span className="text-xs font-medium text-muted-foreground block mb-0.5">
                {task.completedAt ? 'Concluída em' : 'Atualizada'}
              </span>
              <span className="text-xs font-medium tabular-nums">
                {task.completedAt
                  ? format(parseISO(task.completedAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })
                  : task.statusUpdatedAt
                  ? formatDistanceToNow(parseISO(task.statusUpdatedAt), { addSuffix: true, locale: ptBR })
                  : '-'}
              </span>
            </div>
          </div>

          {request.description && (
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-muted-foreground">Descrição</span>
              <p className="text-sm text-foreground whitespace-pre-wrap bg-muted/20 p-3.5 rounded-lg border border-border">
                {request.description}
              </p>
            </div>
          )}

          {request.attachments && request.attachments.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                <Paperclip className="w-3.5 h-3.5" /> Anexos
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {request.attachments.map(att => {
                  const ext = att.fileName.split('.').pop()?.toLowerCase() || '';
                  const isPreviewable = ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext);

                  return (
                    <div key={att.id} className="flex items-center justify-between p-2.5 border border-border rounded-lg bg-muted/20">
                      <span 
                        className={cn(
                          "text-xs font-medium truncate max-w-[180px]",
                          isPreviewable && "cursor-pointer hover:underline text-primary"
                        )} 
                        title={att.fileName}
                        onClick={() => {
                          if (isPreviewable) {
                            setPreviewFile({
                              url: att.fileUrl,
                              fileName: att.fileName,
                              title: att.fileName,
                            });
                          }
                        }}
                      >
                        {att.fileName}
                      </span>
                      <div className="flex items-center gap-1">
                        {isPreviewable && (
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-7 w-7 text-muted-foreground hover:text-foreground" 
                            title="Visualizar"
                            onClick={() => {
                              setPreviewFile({
                                url: att.fileUrl,
                                fileName: att.fileName,
                                title: att.fileName,
                              });
                            }}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </Button>
                        )}
                        {!request.groupCompletedAt && (
                          <a href={`${getFileUrl(att.fileUrl)}?download=1&filename=${encodeURIComponent(att.fileName)}`} target="_blank" rel="noopener noreferrer">
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-foreground" title="Baixar">
                              <Download className="w-3.5 h-3.5" />
                            </Button>
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Visualizador Integrado de Anexo (PDF / Imagem) */}
        <FilePreviewModal
          isOpen={!!previewFile}
          onClose={() => setPreviewFile(null)}
          url={previewFile?.url || null}
          fileName={previewFile?.fileName}
          title={previewFile?.title}
        />
      </DialogContent>
    </Dialog>
  );
}
