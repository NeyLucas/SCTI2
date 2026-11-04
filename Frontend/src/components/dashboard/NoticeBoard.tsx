import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { noticeService, Notice } from "@/services/noticeService";
import { useEffect } from "react";
import { getSocket } from "@/lib/socket";
import { Pin, Paperclip } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { getAvatarUrl, getAvatarColor } from "@/lib/utils";

export function NoticeBoard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: notices = [], isLoading } = useQuery<Notice[]>({
    queryKey: ['notices'],
    queryFn: () => noticeService.getNotices()
  });

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    socket.on('newNotice', () => {
      queryClient.invalidateQueries({ queryKey: ['notices'] });
    });

    socket.on('noticeUpdated', () => {
      queryClient.invalidateQueries({ queryKey: ['notices'] });
    });
    
    socket.on('noticeDeleted', () => {
      queryClient.invalidateQueries({ queryKey: ['notices'] });
    });

    return () => {
      socket.off('newNotice');
      socket.off('noticeUpdated');
      socket.off('noticeDeleted');
    };
  }, [queryClient]);

  const getPriorityColor = (priority?: any) => {
    return priority?.color || '#64748b';
  };

  const getPriorityLabel = (priority?: any) => {
    return priority?.name || 'Geral';
  };

  return (
    <Card className="flex flex-col overflow-hidden h-[500px] xl:h-[690px] w-full border-border bg-card">
      <CardHeader className="pb-4 border-b border-border bg-card shrink-0">
        <div className="flex items-center justify-between gap-4">
          <CardTitle className="text-base font-semibold text-foreground">Mural de Avisos</CardTitle>
          <Badge variant="secondary" className="bg-primary/10 text-primary border-none font-medium tabular-nums">
            {notices.length} {notices.length === 1 ? 'aviso' : 'avisos'}
          </Badge>
        </div>
        <CardDescription className="text-muted-foreground text-xs mt-1">Comunicados recentes da equipe de TI.</CardDescription>
      </CardHeader>
      <CardContent className="p-0 flex-1 overflow-y-auto relative bg-card">
        {isLoading && (
          <div className="absolute inset-0 bg-card/80 flex items-center justify-center z-10">
            <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-primary" />
          </div>
        )}
        <div className="divide-y divide-border">
          {notices.slice(0, 4).map(notice => (
            <div key={notice.id} className={`p-4 sm:p-5 hover:bg-muted/40 transition-colors relative ${notice.pinned ? 'bg-primary/[0.03]' : ''}`}>
              {notice.pinned && (
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary" />
              )}
              <div className="flex justify-between items-start gap-4 mb-1.5">
                <h4 className="font-semibold text-foreground text-sm leading-tight flex items-center gap-2">
                  {notice.pinned && <Pin className="w-3.5 h-3.5 text-primary fill-primary shrink-0" />}
                  {notice.title}
                </h4>
                <div className="flex gap-1.5 shrink-0 items-center">
                  {notice.attachments && notice.attachments.length > 0 && (
                    <Badge variant="outline" className="px-1.5 py-0.5 rounded text-[10px] bg-background text-muted-foreground flex items-center gap-1 border-border">
                      <Paperclip className="w-3 h-3" />
                      {notice.attachments.length}
                    </Badge>
                  )}
                  <span
                    className="px-2 py-0.5 rounded-md text-[11px] font-medium shrink-0 border"
                    style={{ color: getPriorityColor(notice.priority), borderColor: getPriorityColor(notice.priority) }}
                  >
                    {getPriorityLabel(notice.priority)}
                  </span>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground mb-3 leading-relaxed line-clamp-2">{notice.content}</p>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Avatar className="w-4 h-4 shrink-0">
                  <AvatarImage src={getAvatarUrl(notice.author?.avatar)} className="object-cover" />
                  <AvatarFallback className={`${getAvatarColor(notice.author?.name || '')} text-white text-[8px]`}>
                    {notice.author?.name?.charAt(0).toUpperCase() || 'U'}
                  </AvatarFallback>
                </Avatar>
                <span className="font-medium text-foreground/85">{notice.author?.name || 'Autor'}</span>
                <span>•</span>
                <span className="tabular-nums">{format(new Date(notice.createdAt), "dd MMM, HH:mm", { locale: ptBR })}</span>
              </div>
            </div>
          ))}
          {!isLoading && notices.length === 0 && (
            <div className="p-8 text-center text-muted-foreground text-sm">
              Nenhum aviso publicado no momento.
            </div>
          )}
        </div>
      </CardContent>
      {notices.length > 4 && (
        <div className="py-2 text-center border-t border-border bg-muted/30 shrink-0">
          <span className="text-xs text-muted-foreground font-medium">
            + {notices.length - 4} {notices.length - 4 === 1 ? 'aviso adicional' : 'avisos adicionais'}
          </span>
        </div>
      )}
      <div className="p-4 border-t border-border bg-card shrink-0 mt-auto">
        <Button variant="outline" className="w-full text-xs" onClick={() => navigate('/avisos')}>
          Ver todos os avisos
        </Button>
      </div>
    </Card>
  );
}
