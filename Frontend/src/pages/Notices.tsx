import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { noticeService, Notice, NoticeAttachment } from '@/services/noticeService';
import { NoticePriority } from '@/types';
import { api } from '@/lib/api';
import { useAuth } from '@/store/useAuth';
import { getSocket } from '@/lib/socket';
import { useSettings } from '@/contexts/SettingsContext';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Bell, Calendar, User as UserIcon, Pin, Paperclip, Trash2, Edit3, Download, History, X, UploadCloud, Eye } from 'lucide-react';
import { format, addDays, addMinutes } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getAvatarUrl, getAvatarColor, getFileUrl, cn } from '@/lib/utils';
import { FilePreviewModal } from '@/components/common/FilePreviewModal';

export function Notices() {
  const { user } = useAuth();
  const { uploadLimitMb } = useSettings();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editNoticeId, setEditNoticeId] = useState<string | null>(null);
  const [selectedNotice, setSelectedNotice] = useState<Notice | null>(null);
  const [noticeToDelete, setNoticeToDelete] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<{ url: string; fileName: string; title: string } | null>(null);

  // Filters State
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPriority, setFilterPriority] = useState('ALL');
  
  // Form State
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [priority, setPriority] = useState<string>('');
  const [expirationPreset, setExpirationPreset] = useState<string>('1'); // '1', '2', '3', 'custom'
  const [customDate, setCustomDate] = useState<string>('');
  const [files, setFiles] = useState<File[]>([]);
  const [existingAttachments, setExistingAttachments] = useState<NoticeAttachment[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: notices = [], isLoading } = useQuery<Notice[]>({
    queryKey: ['notices'],
    queryFn: () => noticeService.getNotices()
  });

  const { data: history = [], isLoading: isLoadingHistory } = useQuery<Notice[]>({
    queryKey: ['notices', 'history'],
    queryFn: () => noticeService.getHistory()
  });

  const { data: noticePriorities = [] } = useQuery<NoticePriority[]>({
    queryKey: ['noticePriorities'],
    queryFn: async () => {
      const res = await api.get('/notice-priorities');
      return res.data;
    }
  });

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    socket.on('newNotice', () => {
      queryClient.invalidateQueries({ queryKey: ['notices'] });
    });
    socket.on('noticeUpdated', (updatedNotice) => {
      queryClient.invalidateQueries({ queryKey: ['notices'] });
      setSelectedNotice(prev => prev?.id === updatedNotice.id ? updatedNotice : prev);
    });
    socket.on('noticeDeleted', (data) => {
      queryClient.invalidateQueries({ queryKey: ['notices'] });
      queryClient.invalidateQueries({ queryKey: ['notices', 'history'] });
      setSelectedNotice(prev => prev?.id === data.id ? null : prev);
    });

    return () => {
      socket.off('newNotice');
      socket.off('noticeUpdated');
      socket.off('noticeDeleted');
    };
  }, [queryClient]);

  const createMutation = useMutation({
    mutationFn: (data: FormData) => noticeService.createNotice(data),
    onSuccess: () => {
      resetForm();
      setIsDialogOpen(false);
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string, data: FormData }) => noticeService.updateNotice(id, data),
    onSuccess: () => {
      resetForm();
      setIsDialogOpen(false);
    }
  });

  const pinMutation = useMutation({
    mutationFn: ({ id, pinned }: { id: string, pinned: boolean }) => noticeService.pinNotice(id, pinned),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => noticeService.deleteNotice(id),
  });

  const resetForm = () => {
    setTitle('');
    setContent('');
    setPriority('');
    setExpirationPreset('1');
    setCustomDate('');
    setFiles([]);
    setExistingAttachments([]);
    setEditNoticeId(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const toLocalISOString = (date: Date) => {
    const tzOffset = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - tzOffset).toISOString().slice(0, 16);
  };

  const handleOpenDialog = (notice?: Notice) => {
    if (notice) {
      setEditNoticeId(notice.id);
      setTitle(notice.title);
      setContent(notice.content);
      setPriority(notice.priority?.id || '');
      // Determine expiration
      setExpirationPreset('custom');
      setCustomDate(toLocalISOString(new Date(notice.expiresAt)));
      setFiles([]);
      setExistingAttachments(notice.attachments || []);
    } else {
      resetForm();
    }
    setIsDialogOpen(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selectedFiles = Array.from(e.target.files) as File[];
      const validFiles = selectedFiles.filter(f => f.size <= 5 * 1024 * 1024); // 5MB Limit
      if (validFiles.length < selectedFiles.length) {
        toast.warning("Alguns arquivos foram ignorados pois excedem o limite de 5MB.");
      }
      setFiles(prev => [...prev, ...validFiles]);
    }
  };

  const handleRemoveFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleRemoveExistingFile = (index: number) => {
    setExistingAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !content) return;

    let finalExpirationDate = new Date();
    if (expirationPreset === 'custom' && customDate) {
      finalExpirationDate = new Date(customDate);
    } else {
      const amount = parseInt(expirationPreset);
      const val = isNaN(amount) ? 1 : amount;
      finalExpirationDate = addDays(new Date(), val);
    }

    const formData = new FormData();
    formData.append('title', title);
    formData.append('content', content);
    formData.append('priority', priority);
    formData.append('expiresAt', finalExpirationDate.toISOString());
    
    files.forEach(f => {
      formData.append('files', f);
    });

    if (editNoticeId) {
      // Pass retained attachment IDs to the backend
      const retainedIds = existingAttachments.map(att => att.id);
      formData.append('retainedAttachments', JSON.stringify(retainedIds));
      updateMutation.mutate({ id: editNoticeId, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const getPriorityColor = (p?: NoticePriority) => {
    return p?.color || '#64748b';
  };

  const getPriorityLabel = (p?: NoticePriority) => {
    return p?.name || 'Sem Prioridade';
  };

  const canEdit = (notice: Notice) => {
    return user?.role === 'ADMIN' || notice.authorId === user?.id;
  };

  const renderNoticeCard = (notice: Notice, isHistory = false) => (
    <Card 
      key={notice.id} 
      className={`flex flex-col relative overflow-hidden transition-colors hover:border-primary/40 cursor-pointer ${notice.pinned ? 'bg-primary/5 ring-1 ring-primary/20' : ''}`}
      onClick={() => setSelectedNotice(notice)}
    >
      <div className="absolute top-0 left-0 w-1 h-full" style={{ backgroundColor: getPriorityColor(notice.priority) }} />
      
      <CardHeader className="pb-3 relative z-10">
        <div className="flex justify-between items-start gap-4 mb-2">
          <div className="flex flex-wrap gap-2 items-center">
            {notice.pinned && (
              <Badge variant="default" className="px-2 py-0.5 rounded text-xs font-medium bg-primary flex gap-1">
                <Pin className="w-3 h-3" /> Fixado
              </Badge>
            )}
            <Badge variant="outline" className={`px-2 py-0.5 rounded text-xs font-medium border`} style={{ color: getPriorityColor(notice.priority), borderColor: getPriorityColor(notice.priority) }}>
              {getPriorityLabel(notice.priority)}
            </Badge>
            {isHistory && (
              <Badge variant="secondary" className="px-2 py-0.5 rounded text-xs font-medium">
                Expirado
              </Badge>
            )}
            {notice.attachments && notice.attachments.length > 0 && (
              <Badge variant="outline" className="px-1.5 py-0.5 rounded text-[10px] bg-background text-muted-foreground flex items-center gap-1 border-border">
                <Paperclip className="w-3 h-3" />
                {notice.attachments.length}
              </Badge>
            )}
          </div>
          
          <div className="flex gap-1" onClick={e => e.stopPropagation()}>
            {canEdit(notice) && !isHistory && (
              <>
                <Button variant="ghost" size="icon" className={`h-7 w-7 ${notice.pinned ? 'text-primary' : 'text-muted-foreground'}`} onClick={() => pinMutation.mutate({ id: notice.id, pinned: !notice.pinned })} title={notice.pinned ? "Desfixar" : "Fixar"}>
                  <Pin className={`w-4 h-4 ${notice.pinned ? 'fill-primary' : ''}`} />
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground" onClick={() => handleOpenDialog(notice)}>
                  <Edit3 className="w-4 h-4" />
                </Button>
              </>
            )}
            {canEdit(notice) && (
              <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:bg-destructive/10" onClick={(e) => { e.stopPropagation(); setNoticeToDelete(notice.id); }}>
                <Trash2 className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>
        <CardTitle className="text-lg leading-tight line-clamp-2">{notice.title}</CardTitle>
      </CardHeader>
      
      <CardContent className="flex-1 flex flex-col relative z-10">
        <p className="text-sm text-muted-foreground mb-4 flex-1 whitespace-pre-wrap line-clamp-3">{notice.content}</p>
        
        <div className="flex flex-col gap-2 pt-4 border-t border-border mt-auto">
          <div className="flex items-center gap-2 text-xs text-muted-foreground font-medium">
            <Avatar className="w-4 h-4 shrink-0">
              <AvatarImage src={getAvatarUrl(notice.author?.avatar)} className="object-cover" />
              <AvatarFallback className={`${getAvatarColor(notice.author?.name || '')} text-white text-[8px]`}>
                {notice.author?.name?.charAt(0).toUpperCase() || 'U'}
              </AvatarFallback>
            </Avatar>
            <span>{notice.author?.name || "Autor Desconhecido"}</span>
          </div>
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              {format(new Date(notice.createdAt), "dd 'de' MMM, yyyy", { locale: ptBR })}
            </span>
            <span className="text-[10px]">
              Expira: {format(new Date(notice.expiresAt), "dd/MM HH:mm")}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );

  const filteredNotices = notices.filter(n => {
    const matchesSearch = n.title.toLowerCase().includes(searchQuery.toLowerCase()) || n.content.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesPriority = filterPriority === 'ALL' || n.priorityId === filterPriority;
    return matchesSearch && matchesPriority;
  });

  const filteredHistory = history.filter(n => {
    const matchesSearch = n.title.toLowerCase().includes(searchQuery.toLowerCase()) || n.content.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesPriority = filterPriority === 'ALL' || n.priorityId === filterPriority;
    return matchesSearch && matchesPriority;
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-[1420px] 2xl:max-w-[1480px] mx-auto w-full">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground flex items-center gap-2">
            <Bell className="w-6 h-6 text-primary" />
            Mural de Avisos
          </h1>
        </div>
        
        {(user?.role === 'ADMIN' || user?.role === 'SUPERVISOR') && (
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button className="w-full sm:w-auto shrink-0" onClick={() => handleOpenDialog()}>
                <Plus className="w-4 h-4 mr-2" />
                Novo Aviso
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editNoticeId ? 'Editar Aviso' : 'Criar Novo Aviso'}</DialogTitle>
              </DialogHeader>
              <form onSubmit={onSubmit} className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label htmlFor="title">Título <span className="text-destructive ml-0.5">*</span></Label>
                  <Input id="title" value={title} onChange={e => setTitle(e.target.value)} required />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="content">Conteúdo <span className="text-destructive ml-0.5">*</span></Label>
                  <Textarea id="content" rows={4} value={content} onChange={e => setContent(e.target.value)} required />
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Prioridade <span className="text-destructive ml-0.5">*</span></Label>
                    <Select value={priority} onValueChange={(v: string) => setPriority(v)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione a prioridade" />
                      </SelectTrigger>
                      <SelectContent>
                        {noticePriorities.map(p => (
                          <SelectItem key={p.id} value={p.id}>
                            <div className="flex items-center gap-2">
                              <div className="w-3 h-3 rounded-full" style={{ backgroundColor: p.color }} />
                              {p.name}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Duração <span className="text-destructive ml-0.5">*</span></Label>
                    <Select value={expirationPreset} onValueChange={setExpirationPreset}>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione o tempo" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1 Dia</SelectItem>
                        <SelectItem value="2">2 Dias</SelectItem>
                        <SelectItem value="3">3 Dias</SelectItem>
                        <SelectItem value="custom">Personalizado</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {expirationPreset === 'custom' && (
                  <div className="p-3 bg-primary/5 rounded-lg border border-primary/20 space-y-2 animate-in fade-in slide-in-from-top-1 duration-200">
                    <Label htmlFor="customDate" className="text-xs font-semibold text-primary">Expiração <span className="text-destructive ml-0.5">*</span></Label>
                    <Input 
                      id="customDate" 
                      type="datetime-local" 
                      value={customDate} 
                      onChange={e => setCustomDate(e.target.value)} 
                      min={toLocalISOString(new Date())}
                      className="bg-background"
                      required 
                    />
                  </div>
                )}

                <div className="space-y-2 pt-2 border-t border-border">
                  <Label>Anexos</Label>
                  
                  {existingAttachments.length > 0 && (
                    <div className="mb-4 space-y-2">
                      <span className="text-xs font-semibold text-muted-foreground uppercase">Anexados</span>
                      <div className="flex flex-wrap gap-2">
                        {existingAttachments.map((file, i) => (
                          <div key={file.id} className="flex items-center bg-secondary/50 px-2 py-1 rounded text-xs border">
                            <Paperclip className="w-3 h-3 mr-1 opacity-50" />
                            <span className="truncate max-w-[150px]">{file.fileName}</span>
                            <button type="button" onClick={() => handleRemoveExistingFile(i)} className="ml-2 text-red-500 hover:text-red-700" title="Apagar este anexo">
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <input
                    type="file"
                    className="hidden"
                    id="notice-files"
                    multiple
                    onChange={(e) => {
                      if (e.target.files) {
                        const newFiles = Array.from(e.target.files);
                        const limitBytes = uploadLimitMb * 1024 * 1024;
                        const oversized = newFiles.filter(f => f.size > limitBytes);
                        
                        if (oversized.length > 0) {
                          toast.error(`Arquivo excedeu o limite máximo de ${uploadLimitMb}MB.`);
                          e.target.value = '';
                          return;
                        }
                        
                        setFiles(prev => [...prev, ...newFiles]);
                      }
                    }}
                  />
                  <label htmlFor="notice-files" className="border-2 border-dashed rounded-md p-4 flex flex-col items-center justify-center text-muted-foreground bg-muted/10 cursor-pointer hover:bg-muted/20 transition-colors">
                    <UploadCloud className="w-8 h-8 mb-2" />
                    <span className="text-sm font-medium">Clique para adicionar anexos</span>
                    
                  </label>

                  {files.length > 0 && (
                    <div className="mt-2 space-y-2">
                      <span className="text-xs font-semibold text-muted-foreground uppercase">Novos arquivos a enviar</span>
                      <div className="flex flex-wrap gap-2">
                        {files.map((file, i) => (
                          <div key={`new-${i}`} className="flex items-center bg-muted px-2 py-1 rounded text-xs border border-primary/20">
                            <span className="truncate max-w-[150px]">{file.name}</span>
                            <button type="button" onClick={() => handleRemoveFile(i)} className="ml-2 text-red-500 hover:text-red-700">
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <DialogFooter className="pt-4">
                  <Button type="button" variant="ghost" onClick={() => setIsDialogOpen(false)}>Cancelar</Button>
                  <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                    Salvar
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-4 bg-card p-4 border rounded-lg">
        <div className="flex-1">
          <Input 
            placeholder="Buscar avisos por título ou conteúdo..." 
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="w-full sm:w-64">
          <Select value={filterPriority} onValueChange={setFilterPriority}>
            <SelectTrigger>
              <SelectValue placeholder="Todas as Prioridades" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Todas as Prioridades</SelectItem>
              {noticePriorities.map(p => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Tabs defaultValue="active" className="w-full">
        <TabsList className="mb-6 bg-transparent h-auto p-0 gap-6 border-b rounded-none w-full justify-start overflow-x-auto">
          <TabsTrigger value="active" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-2 py-3 gap-2">
            <Bell className="w-4 h-4" /> Avisos Ativos
          </TabsTrigger>
          <TabsTrigger value="history" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-2 py-3 gap-2">
            <History className="w-4 h-4" /> Meu Histórico
          </TabsTrigger>
        </TabsList>
        
        <TabsContent value="active" className="mt-0 focus-visible:outline-none">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {isLoading ? (
              <div className="col-span-full flex items-center justify-center p-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : filteredNotices.length === 0 ? (
              <div className="col-span-full flex flex-col items-center justify-center text-muted-foreground p-12 text-center bg-card rounded-lg border border-border">
                <Bell className="w-12 h-12 mb-4 opacity-20" />
                <h3 className="font-medium text-lg text-foreground mb-1">Nenhum aviso ativo</h3>
                <p className="text-sm">O mural está vazio no momento.</p>
              </div>
            ) : (
              filteredNotices.map(notice => renderNoticeCard(notice, false))
            )}
          </div>
        </TabsContent>

        <TabsContent value="history" className="mt-0 focus-visible:outline-none">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {isLoadingHistory ? (
              <div className="col-span-full flex items-center justify-center p-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : filteredHistory.length === 0 ? (
              <div className="col-span-full flex flex-col items-center justify-center text-muted-foreground p-12 text-center bg-card rounded-lg border border-border">
                <History className="w-12 h-12 mb-4 opacity-20" />
                <h3 className="font-medium text-lg text-foreground mb-1">Seu histórico está vazio</h3>
                <p className="text-sm">Avisos criados por você que expiraram aparecerão aqui.</p>
              </div>
            ) : (
              filteredHistory.map(notice => renderNoticeCard(notice, true))
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* DETALHES DO AVISO (MODAL) */}
      <Dialog open={!!selectedNotice} onOpenChange={(open) => !open && setSelectedNotice(null)}>
        <DialogContent className="max-w-xl p-0 gap-0 overflow-hidden">
          {selectedNotice && (
            <>
              <div className="bg-card px-5 py-4 border-b border-border">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-3">
                    <Badge variant="outline" className={`font-semibold px-2.5 py-0.5 border`} style={{ color: getPriorityColor(selectedNotice.priority), borderColor: getPriorityColor(selectedNotice.priority) }}>
                      {getPriorityLabel(selectedNotice.priority)}
                    </Badge>
                    {selectedNotice.pinned && (
                      <Badge variant="default" className="font-semibold px-2.5 py-0.5 border bg-primary text-primary-foreground flex gap-1">
                        <Pin className="w-3.5 h-3.5" /> Fixado
                      </Badge>
                    )}
                  </div>
                  
                  <div className="flex items-center gap-2 pr-12">
                    <span className="text-xs text-muted-foreground font-mono bg-muted/50 px-2 py-1 rounded">
                      ID: {selectedNotice.id.substring(0, 8)}
                    </span>
                  </div>
                </div>
                <DialogHeader>
                  <DialogTitle className="text-xl font-bold leading-tight mt-1 text-left">
                    {selectedNotice.title}
                  </DialogTitle>
                </DialogHeader>
              </div>

              <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
                <div>
                  <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
                    <Calendar className="w-4 h-4" /> Detalhes do Aviso
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground block mb-1">Autor</span>
                      <div className="flex items-center gap-2">
                        <Avatar className="w-5 h-5 shrink-0">
                          <AvatarImage src={getAvatarUrl(selectedNotice.author?.avatar)} className="object-cover" />
                          <AvatarFallback className={`${getAvatarColor(selectedNotice.author?.name || '')} text-white text-[9px]`}>
                            {selectedNotice.author?.name?.charAt(0).toUpperCase() || 'U'}
                          </AvatarFallback>
                        </Avatar>
                        <span className="font-medium">{selectedNotice.author?.name || "Autor Desconhecido"}</span>
                      </div>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">Prioridade</span>
                      <span className="font-medium" style={{ color: getPriorityColor(selectedNotice.priority) }}>{getPriorityLabel(selectedNotice.priority)}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">Criado em</span>
                      <span>{format(new Date(selectedNotice.createdAt), "dd 'de' MMMM, HH:mm", { locale: ptBR })}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">Expira em</span>
                      <span>{format(new Date(selectedNotice.expiresAt), "dd 'de' MMMM, HH:mm", { locale: ptBR })}</span>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="text-sm font-semibold mb-2">Descrição</h4>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap bg-muted/10 p-4 rounded-md border">
                    {selectedNotice.content}
                  </p>
                </div>

                {selectedNotice.attachments && selectedNotice.attachments.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
                      <Paperclip className="w-4 h-4" /> Anexos ({selectedNotice.attachments.length})
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {selectedNotice.attachments.map(att => {
                        const ext = att.fileName.split('.').pop()?.toLowerCase() || '';
                        const isPreviewable = ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext);

                        return (
                          <div key={att.id} className="flex items-center justify-between p-3 border rounded-md bg-card">
                            <span 
                              className={cn(
                                "text-xs truncate max-w-[180px]",
                                isPreviewable && "cursor-pointer hover:underline text-primary font-medium"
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
                                  size="sm"
                                  className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                                  title="Visualizar anexo"
                                  onClick={() => {
                                    setPreviewFile({
                                      url: att.fileUrl,
                                      fileName: att.fileName,
                                      title: att.fileName,
                                    });
                                  }}
                                >
                                  <Eye className="w-4 h-4" />
                                </Button>
                              )}
                              <a href={`${getFileUrl(att.fileUrl)}?download=1&filename=${encodeURIComponent(att.fileName)}`} target="_blank" rel="noopener noreferrer">
                                <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground" title="Baixar">
                                  <Download className="w-4 h-4" />
                                </Button>
                              </a>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Confirmação de Exclusão de Aviso */}
      <ConfirmDialog
        open={!!noticeToDelete}
        onOpenChange={(open) => !open && setNoticeToDelete(null)}
        title="Excluir Aviso"
        description="Tem certeza que deseja excluir permanentemente este comunicado do mural de avisos?"
        onConfirm={() => {
          if (noticeToDelete) {
            deleteMutation.mutate(noticeToDelete);
            setNoticeToDelete(null);
          }
        }}
      />

      {/* Visualizador Integrado de Anexos de Avisos (PDF / Imagem) */}
      <FilePreviewModal
        isOpen={!!previewFile}
        onClose={() => setPreviewFile(null)}
        url={previewFile?.url || null}
        fileName={previewFile?.fileName}
        title={previewFile?.title}
      />
    </div>
  );
}
