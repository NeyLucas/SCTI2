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
    <Card className="col-span-12 lg:col-span-7 flex flex-col overflow-hidden h-[500px] lg:h-[600px] xl:h-full">
      <CardHeader className="pb-4 border-b border-border bg-primary text-primary-foreground shrink-0">
        <div className="flex items-center justify-between gap-4">
          <CardTitle>Mural de Avisos</CardTitle>
          <Badge variant="secondary" className="bg-primary-foreground/20 text-primary-foreground hover:bg-primary-foreground/30 border-none">
            {notices.length} {notices.length === 1 ? 'Aviso' : 'Avisos'}
          </Badge>
        </div>
        <CardDescription className="text-primary-foreground/80 mt-1">Comunicados recentes da equipe de TI.</CardDescription>
      </CardHeader>
      <CardContent className="p-0 flex-1 overflow-y-auto relative bg-background">
        {isLoading && (
           <div className="absolute inset-0 bg-background/50 flex items-center justify-center backdrop-blur-sm z-10">
             <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
           </div>
        )}
        <div className="divide-y divide-border">
          {notices.slice(0, 4).map(notice => (
            <div key={notice.id} className={`p-4 sm:p-5 hover:bg-muted/50 transition-colors relative ${notice.pinned ? 'bg-primary/5' : ''}`}>
              {notice.pinned && (
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary"></div>
              )}
              <div className="flex justify-between items-start gap-4 mb-2">
                <h4 className="font-semibold text-foreground text-sm sm:text-base leading-tight flex items-center gap-2">
                  {notice.pinned && <Pin className="w-3.5 h-3.5 text-primary fill-primary" />}
                  {notice.title}
                </h4>
                <div className="flex gap-2 shrink-0 items-center">
                   {notice.attachments && notice.attachments.length > 0 && (
                     <Badge variant="outline" className="px-1.5 py-0.5 rounded text-[10px] bg-background text-muted-foreground flex items-center gap-1 border-border">
                        <Paperclip className="w-3 h-3" />
                        {notice.attachments.length}
                     </Badge>
                   )}
                   <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider shrink-0 border" style={{ color: getPriorityColor(notice.priority), borderColor: getPriorityColor(notice.priority) }}>
                     {getPriorityLabel(notice.priority)}
                   </span>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground mb-3 leading-relaxed line-clamp-2">{notice.content}</p>
              <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                <Avatar className="w-4 h-4 shrink-0">
                  <AvatarImage src={getAvatarUrl(notice.author?.avatar)} className="object-cover" />
                  <AvatarFallback className={`${getAvatarColor(notice.author?.name || '')} text-white text-[8px]`}>
                    {notice.author?.name?.charAt(0).toUpperCase() || 'U'}
                  </AvatarFallback>
                </Avatar>
                <span className="font-medium text-foreground/80">{notice.author?.name || 'Autor'}</span>
                <span>•</span>
                <span className="font-mono">{format(new Date(notice.createdAt), "dd MMM, HH:mm", { locale: ptBR })}</span>
              </div>
            </div>
          ))}
          {!isLoading && notices.length === 0 && (
            <div className="p-8 text-center text-muted-foreground text-sm">
              Nenhum aviso no momento.
            </div>
          )}
        </div>
      </CardContent>
      {notices.length > 4 && (
        <div className="py-2.5 text-center border-t border-border bg-muted/30 shrink-0">
           <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">
             + {notices.length - 4} {notices.length - 4 === 1 ? 'Aviso Oculto' : 'Avisos Ocultos'}
           </span>
        </div>
      )}
      <div className="p-4 border-t border-border bg-card shrink-0 mt-auto">
        <Button variant="outline" className="w-full text-xs" onClick={() => navigate('/avisos')}>
          Ver Todos os Avisos
        </Button>
      </div>
    </Card>
  );
}
