import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { TaskRequest, Task, TaskPrioritySla } from '@/types';
import { Badge } from '@/components/ui/badge';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Paperclip, Download, Copy, Check, Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getAvatarUrl, getAvatarColor, getFileUrl, cn } from '@/lib/utils';
import { copyToClipboard } from '@/lib/clipboard';
import { FilePreviewModal } from '@/components/common/FilePreviewModal';

interface RequestDetailsModalProps {
  request: TaskRequest | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function RequestDetailsModal({ request, open, onOpenChange }: RequestDetailsModalProps) {
  const [copied, setCopied] = useState(false);
  const [previewFile, setPreviewFile] = useState<{ url: string; fileName: string; title: string } | null>(null);

  if (!request) return null;

  const getPriorityLabel = (priority?: TaskPrioritySla) => {
    return priority?.name || 'Geral';
  };

  const getPriorityBadgeClass = (priority?: TaskPrioritySla) => {
    return priority?.color || '#64748b';
  };

  const hasAwaitingTask = (tasks: Task[]) => {
    if (!tasks || tasks.length === 0) return false;
    return tasks.some(t => t.status === 'AWAITING_CONFIRMATION');
  };

  const getGroupStatus = () => {
    if (request.groupCompletedAt) {
      return <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30">Concluído</Badge>;
    }
    const tasks = request.tasks || [];
    if (tasks.length === 0) return <Badge variant="outline">Sem responsáveis</Badge>;
    if (hasAwaitingTask(tasks)) {
      return <Badge className="bg-sky-500/15 text-sky-700 dark:text-sky-400 border-sky-500/30">Aguardando Aprovação</Badge>;
    }
    return <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30">Em Andamento</Badge>;
  };

  const handleCopyId = async () => {
    const ok = await copyToClipboard(request.id);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const uniqueAssignees = Array.from(
    new Map(
      (request.tasks || [])
        .filter(t => t.assignee && t.assignee.name)
        .map(t => [t.assignee!.id, t.assignee!])
    ).values()
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-0 gap-0 overflow-hidden">
        <div className="px-5 py-4 border-b border-border bg-card">
          <div className="flex items-center justify-between gap-2 mb-2 pr-8">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="border" style={{ color: getPriorityBadgeClass(request.priority), borderColor: getPriorityBadgeClass(request.priority) }}>
                {getPriorityLabel(request.priority)}
              </Badge>
              {getGroupStatus()}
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
              <span className="text-xs font-medium text-muted-foreground block mb-0.5">Criada em</span>
              <span className="text-xs font-medium tabular-nums">
                {format(parseISO(request.requestedAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-muted/20 border border-border">
              <span className="text-xs font-medium text-muted-foreground block mb-0.5">Concluída em</span>
              <span className={request.groupCompletedAt ? "text-xs font-medium text-emerald-600 dark:text-emerald-400 tabular-nums" : "text-xs text-muted-foreground"}>
                {request.groupCompletedAt ? format(parseISO(request.groupCompletedAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR }) : 'Em andamento'}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-muted-foreground">Responsáveis</span>
            <div className="bg-muted/20 p-3 rounded-lg border border-border flex flex-wrap gap-2">
              {uniqueAssignees.length > 0 ? (
                uniqueAssignees.map((assignee) => (
                  <div key={assignee.id} className="flex items-center gap-1.5 bg-card border border-border px-2.5 py-1 rounded-md text-xs font-medium">
                    <Avatar className="w-4 h-4 shrink-0">
                      <AvatarImage src={getAvatarUrl(assignee.avatar)} className="object-cover" />
                      <AvatarFallback className={`${getAvatarColor(assignee.name)} text-white text-[8px]`}>
                        {assignee.name.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <span>{assignee.name}</span>
                  </div>
                ))
              ) : (
                <span className="text-muted-foreground text-xs">-</span>
              )}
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
