import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { noticeService, Notice } from "@/services/noticeService";
import { useEffect } from "react";
import { getSocket } from "@/lib/socket";

export function NoticeBoard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: activeNotices = [], isLoading } = useQuery<Notice[]>({
    queryKey: ['notices', 'active'],
    queryFn: () => noticeService.getNotices(true)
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

    return () => {
      socket.off('newNotice');
      socket.off('noticeUpdated');
    };
  }, [queryClient]);

  const getPriorityColor = (priority: string) => {
    switch(priority) {
      case 'HIGH': return 'bg-destructive/10 text-destructive';
      case 'MEDIUM': return 'bg-warning/10 text-warning';
      case 'LOW': return 'bg-success/10 text-success';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  return (
    <Card className="col-span-12 lg:col-span-7 flex flex-col overflow-hidden h-[500px] lg:h-[600px] xl:h-full">
      <CardHeader className="pb-4 border-b border-border bg-primary text-primary-foreground shrink-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <CardTitle>Mural de Avisos</CardTitle>
          <Badge variant="secondary" className="bg-primary-foreground/20 text-primary-foreground hover:bg-primary-foreground/30 border-none">
            {activeNotices.length} {activeNotices.length === 1 ? 'Aviso' : 'Avisos'}
          </Badge>
        </div>
        <CardDescription className="text-primary-foreground/80 mt-1">Comunicados recentes da equipe de TI.</CardDescription>
      </CardHeader>
      <CardContent className="p-0 flex-1 overflow-y-auto relative">
        {isLoading && (
           <div className="absolute inset-0 bg-background/50 flex items-center justify-center backdrop-blur-sm z-10">
             <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
           </div>
        )}
        <div className="divide-y divide-border">
          {activeNotices.slice(0, 4).map(notice => (
            <div key={notice.id} className="p-4 sm:p-5 hover:bg-muted/50 transition-colors">
              <div className="flex justify-between items-start gap-4 mb-2">
                <h4 className="font-semibold text-foreground text-sm sm:text-base leading-tight">{notice.title}</h4>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider shrink-0 ${getPriorityColor(notice.priority)}`}>
                  {notice.priority === 'HIGH' ? 'Importante' : notice.priority === 'MEDIUM' ? 'Médio' : 'Baixo'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground mb-3 leading-relaxed">{notice.content}</p>
              <div className="flex items-center gap-2 text-[10px] text-muted-foreground font-mono">
                <span>{notice.author.name}</span>
                <span>•</span>
                <span>{format(new Date(notice.createdAt), "dd MMM, HH:mm", { locale: ptBR })}</span>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
      {activeNotices.length > 4 && (
        <div className="py-2.5 text-center border-t border-border bg-muted/30 shrink-0">
           <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">
             + {activeNotices.length - 4} {activeNotices.length - 4 === 1 ? 'Aviso Não Exibido' : 'Avisos Não Exibidos'}
           </span>
        </div>
      )}
      <div className="p-4 border-t border-border bg-card shrink-0 mt-auto">
        <Button variant="outline" className="w-full text-xs" onClick={() => navigate('/avisos')} disabled={activeNotices.length <= 4}>
          Ver Todos os Avisos
        </Button>
      </div>
    </Card>
  );
}
