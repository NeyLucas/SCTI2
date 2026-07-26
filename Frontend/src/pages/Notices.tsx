import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { noticeService, Notice } from '@/services/noticeService';
import { useAuth } from '@/store/useAuth';
import { getSocket } from '@/lib/socket';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Bell, Calendar, User as UserIcon } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export function Notices() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [priority, setPriority] = useState<'LOW'|'MEDIUM'|'HIGH'>('MEDIUM');

  const { data: notices = [], isLoading } = useQuery<Notice[]>({
    queryKey: ['notices', 'all'],
    queryFn: () => noticeService.getNotices(false)
  });

  const createNoticeMutation = useMutation({
    mutationFn: (data: Partial<Notice>) => noticeService.createNotice(data),
    onSuccess: () => {
      setIsDialogOpen(false);
      queryClient.invalidateQueries({ queryKey: ['notices'] });
      setTitle('');
      setContent('');
      setPriority('MEDIUM');
    }
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, active }: { id: string, active: boolean }) => noticeService.updateNotice(id, { active }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notices'] });
    }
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

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !content) return;
    createNoticeMutation.mutate({ title, content, priority, active: true });
  };

  const getPriorityColor = (p: string) => {
    switch(p) {
      case 'HIGH': return 'bg-destructive/10 text-destructive border-destructive/20';
      case 'MEDIUM': return 'bg-warning/10 text-warning border-warning/20';
      case 'LOW': return 'bg-success/10 text-success border-success/20';
      default: return 'bg-muted text-muted-foreground border-border';
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Bell className="w-8 h-8 text-primary" />
            Mural de Avisos
          </h1>
          <p className="text-muted-foreground mt-2">Comunicados gerais da infraestrutura de TI.</p>
        </div>
        
        {/* Only admins/supervisors might want to create notices */}
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Novo Aviso
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Criar Novo Aviso</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label htmlFor="title">Título</Label>
                <Input id="title" value={title} onChange={e => setTitle(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="content">Conteúdo</Label>
                <Textarea id="content" rows={4} value={content} onChange={e => setContent(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="priority">Prioridade</Label>
                <Select value={priority} onValueChange={(v: any) => setPriority(v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione a prioridade" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="LOW">Baixa</SelectItem>
                    <SelectItem value="MEDIUM">Média</SelectItem>
                    <SelectItem value="HIGH">Alta</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button type="submit" className="w-full" disabled={createNoticeMutation.isPending}>
                Publicar Aviso
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {isLoading ? (
          <div className="col-span-full flex items-center justify-center p-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : notices.length === 0 ? (
          <div className="col-span-full flex flex-col items-center justify-center text-muted-foreground p-12 text-center bg-card rounded-lg border border-border">
            <Bell className="w-12 h-12 mb-4 opacity-20" />
            <h3 className="font-medium text-lg text-foreground mb-1">Nenhum aviso encontrado</h3>
            <p className="text-sm">O mural está vazio no momento.</p>
          </div>
        ) : (
          notices.map(notice => (
            <Card key={notice.id} className={`flex flex-col relative overflow-hidden transition-all hover:shadow-md ${!notice.active ? 'opacity-70 grayscale-[0.5]' : ''}`}>
              <div className={`absolute top-0 left-0 w-1 h-full ${notice.priority === 'HIGH' ? 'bg-destructive' : notice.priority === 'MEDIUM' ? 'bg-warning' : 'bg-success'}`} />
              <CardHeader className="pb-3 relative z-10">
                <div className="flex justify-between items-start gap-4 mb-2">
                  <Badge variant="outline" className={`${getPriorityColor(notice.priority)} px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border`}>
                    {notice.priority === 'HIGH' ? 'Importante' : notice.priority === 'MEDIUM' ? 'Médio' : 'Baixo'}
                  </Badge>
                  {!notice.active && (
                    <Badge variant="secondary" className="text-[10px]">Inativo</Badge>
                  )}
                </div>
                <CardTitle className="text-lg leading-tight">{notice.title}</CardTitle>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col relative z-10">
                <p className="text-sm text-muted-foreground mb-4 flex-1 whitespace-pre-wrap">{notice.content}</p>
                <div className="flex flex-col gap-2 pt-4 border-t border-border mt-auto">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground font-medium">
                    <UserIcon className="w-3.5 h-3.5" />
                    {notice.author.name}
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      {format(new Date(notice.createdAt), "dd 'de' MMM, yyyy", { locale: ptBR })}
                    </span>
                    {(user?.role === 'ADMIN' || notice.authorId === user?.id) && (
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="h-6 px-2 text-[10px]"
                        onClick={() => toggleActiveMutation.mutate({ id: notice.id, active: !notice.active })}
                      >
                        {notice.active ? 'Desativar' : 'Reativar'}
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
