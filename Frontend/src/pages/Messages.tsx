import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { useAuth } from '@/store/useAuth';
import { api } from '@/lib/api';
import { messageService, Message } from '@/services/messageService';
import { getSocket } from '@/lib/socket';
import { useSettings } from '@/contexts/SettingsContext';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { htmlToFormattedText } from '@/lib/pasteHtmlToText';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AudioPlayer } from '@/components/AudioPlayer';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getAvatarUrl, getAvatarColor, getFileUrl, cn } from '@/lib/utils';
import { Pin, Send, Search, Paperclip, X, FileText, Download, Mic, Square, ImageIcon, FileIcon, Maximize2, ArrowLeft, Trash2, Pause, Eye, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useNotifications } from '@/contexts/NotificationContext';
import { FilePreviewModal } from '@/components/common/FilePreviewModal';
import AnimatedTabs from '@/components/ui/animated-tabs';
import { useKeyedAsyncAction } from '@/hooks/useAsyncAction';

interface User {
  id: string;
  name: string;
  role: string;
  avatar?: string;
  profile?: {
    id: string;
    name: string;
  } | null;
}

export function Messages() {
  const { user: currentUser } = useAuth();
  const { uploadLimitMb } = useSettings();
  const location = useLocation();
  const queryClient = useQueryClient();
  
  const [selectedUserId, setSelectedUserId] = useState<string | null>(location.state?.userId || null);
  const [messageInput, setMessageInput] = useState('');
  const [attachments, setAttachments] = useState<File[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'all'|'pinned'>('all');
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);

  // Audio Recording State
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [previewFile, setPreviewFile] = useState<{ url: string; fileName: string; title: string } | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const shouldSendRef = useRef<boolean>(false);
  const recordingTargetUserIdRef = useRef<string | null>(null);
  const sendLockRef = useRef<boolean>(false);
  const pinAction = useKeyedAsyncAction<string>();

  // Preview State
  const [previewMedia, setPreviewMedia] = useState<{url: string, type: string, file: File} | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const { data: users = [] } = useQuery<User[]>({
    queryKey: ['scoped-users', 'messages'],
    queryFn: async () => {
      const response = await api.get('/users?scope=messages');
      return response.data.users || response.data;
    }
  });

  const { data: messages = [], isLoading: isLoadingMessages } = useQuery<Message[]>({
    queryKey: ['messages', selectedUserId],
    queryFn: () => messageService.getMessages(selectedUserId!),
    enabled: !!selectedUserId
  });

  const { data: unreadData } = useQuery({
    queryKey: ['unreadMessagesCount'],
    queryFn: messageService.getUnreadCount,
    refetchInterval: 30000,
  });
  const unreadBySender = unreadData?.bySender || {};
  const { clearEntityNotifications } = useNotifications();

  useEffect(() => {
    if (selectedUserId) {
      clearEntityNotifications(selectedUserId, 'MESSAGE');
      if (unreadBySender[selectedUserId]) {
        messageService.markAsRead(selectedUserId).then(() => {
          queryClient.invalidateQueries({ queryKey: ['unreadMessagesCount'] });
        }).catch(() => {});
      }
    }
  }, [selectedUserId, unreadBySender, queryClient]);

  const sendMessageMutation = useMutation({
    mutationFn: (data: { content: string, files: File[], recipientId?: string }) => 
      messageService.sendMessage(data.recipientId || selectedUserId!, data.content, data.files),
    onSuccess: (newMessage, variables) => {
      setMessageInput('');
      setAttachments([]);
      if (previewMedia) {
        URL.revokeObjectURL(previewMedia.url);
        setPreviewMedia(null);
      }
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
        textareaRef.current.focus();
      }
      const targetId = variables.recipientId || selectedUserId;
      queryClient.setQueryData(['messages', targetId], (old: Message[] = []) => {
        if (old.some(m => m.id === newMessage.id)) return old;
        return [...old, newMessage];
      });
      setTimeout(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
      }, 100);
    }
  });

  const pinMessageMutation = useMutation({
    mutationFn: (id: string) => messageService.pinMessage(id),
    onSuccess: (updatedMessage) => {
      queryClient.setQueryData(['messages', selectedUserId], (old: Message[] = []) => 
        old.map(m => m.id === updatedMessage.id ? updatedMessage : m)
      );
    }
  });

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleNewMessage = (newMessage: Message) => {
      queryClient.invalidateQueries({ queryKey: ['unreadMessagesCount'] });
      if (
        (newMessage.senderId === currentUser?.id && newMessage.receiverId === selectedUserId) ||
        (newMessage.senderId === selectedUserId && newMessage.receiverId === currentUser?.id)
      ) {
        queryClient.setQueryData(['messages', selectedUserId], (old: Message[] = []) => {
          if (old.some(m => m.id === newMessage.id)) return old;
          return [...old, newMessage];
        });
        setTimeout(() => {
          if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
          }
        }, 100);
      }
    };

    const handleMessagesRead = () => {
      queryClient.invalidateQueries({ queryKey: ['unreadMessagesCount'] });
    };

    const handlePinnedMessage = (updatedMessage: Message) => {
      if (
        (updatedMessage.senderId === currentUser?.id && updatedMessage.receiverId === selectedUserId) ||
        (updatedMessage.senderId === selectedUserId && updatedMessage.receiverId === currentUser?.id)
      ) {
        queryClient.setQueryData(['messages', selectedUserId], (old: Message[] = []) => 
          old.map(m => m.id === updatedMessage.id ? updatedMessage : m)
        );
      }
    };

    socket.on('newMessage', handleNewMessage);
    socket.on('messagesRead', handleMessagesRead);
    socket.on('messagePinned', handlePinnedMessage);

    return () => {
      socket.off('newMessage', handleNewMessage);
      socket.off('messagesRead', handleMessagesRead);
      socket.off('messagePinned', handlePinnedMessage);
    };
  }, [currentUser?.id, selectedUserId, queryClient]);

  useEffect(() => {
    if (!isLoadingMessages && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [isLoadingMessages, messages]);

  // Audio Recording Handlers
  const cancelRecording = () => {
    shouldSendRef.current = false;
    if (recordingIntervalRef.current) {
      clearInterval(recordingIntervalRef.current);
      recordingIntervalRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch (e) {}
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => {
        try {
          track.stop();
        } catch (e) {}
      });
      mediaStreamRef.current = null;
    }
    audioChunksRef.current = [];
    setIsRecording(false);
    setIsPaused(false);
    setRecordingTime(0);
    recordingTargetUserIdRef.current = null;
  };

  const startRecording = async () => {
    if (!selectedUserId) return;
    try {
      // Limpar qualquer gravação prévia
      cancelRecording();

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];
      shouldSendRef.current = false;
      recordingTargetUserIdRef.current = selectedUserId;

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        // Encerra os tracks do microfone para desativar o ícone de gravação no navegador
        if (mediaStreamRef.current) {
          mediaStreamRef.current.getTracks().forEach(track => {
            try {
              track.stop();
            } catch (e) {}
          });
          mediaStreamRef.current = null;
        }

        // Envia SOMENTE se a flag de envio estiver ativa e o target ainda for válido
        if (shouldSendRef.current && recordingTargetUserIdRef.current) {
          const targetId = recordingTargetUserIdRef.current;
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          if (audioBlob.size > 0) {
            const audioFile = new File(
              [audioBlob],
              `Audio_${format(new Date(), 'yyyyMMdd_HHmmss')}.webm`,
              { type: 'audio/webm' }
            );
            sendMessageMutation.mutate({ content: '', files: [audioFile], recipientId: targetId });
          }
        }

        audioChunksRef.current = [];
        shouldSendRef.current = false;
        recordingTargetUserIdRef.current = null;
      };

      mediaRecorder.start();
      setIsRecording(true);
      setIsPaused(false);
      setRecordingTime(0);
      recordingIntervalRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } catch (err) {
      console.error("Erro ao acessar microfone", err);
      import('sonner').then(({ toast }) => {
        toast.error('Não foi possível acessar o microfone. Verifique as permissões do navegador.');
      });
      cancelRecording();
    }
  };

  const togglePauseRecording = () => {
    if (!mediaRecorderRef.current) return;

    if (!isPaused && mediaRecorderRef.current.state === 'recording') {
      try {
        mediaRecorderRef.current.pause();
        setIsPaused(true);
        if (recordingIntervalRef.current) {
          clearInterval(recordingIntervalRef.current);
          recordingIntervalRef.current = null;
        }
      } catch (err) {
        console.error("Erro ao pausar gravação", err);
      }
    } else if (isPaused && mediaRecorderRef.current.state === 'paused') {
      try {
        mediaRecorderRef.current.resume();
        setIsPaused(false);
        recordingIntervalRef.current = setInterval(() => {
          setRecordingTime(prev => prev + 1);
        }, 1000);
      } catch (err) {
        console.error("Erro ao retomar gravação", err);
      }
    }
  };

  const sendRecording = () => {
    if (sendLockRef.current || sendMessageMutation.isPending) return;
    if (mediaRecorderRef.current && isRecording) {
      shouldSendRef.current = true;
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
        recordingIntervalRef.current = null;
      }
      setIsRecording(false);
      setIsPaused(false);
      setRecordingTime(0);
      try {
        mediaRecorderRef.current.stop();
      } catch (e) {}
    }
  };

  // Cancela imediatamente qualquer gravação caso o usuário troque de conversa
  useEffect(() => {
    if (isRecording) {
      cancelRecording();
    }
  }, [selectedUserId]);

  // Cancela a gravação e libera o microfone ao sair da tela/desmontar o componente
  useEffect(() => {
    return () => {
      cancelRecording();
    };
  }, []);

  // Drag & Drop Handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };
  const handleDragLeave = () => setIsDragging(false);
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleFiles = (files: File[]) => {
    const validFiles = files.filter(f => f.size <= uploadLimitMb * 1024 * 1024);
    if (validFiles.length < files.length) {
      import('sonner').then(({ toast }) => {
        toast.error(`Alguns arquivos excederam o limite máximo de ${uploadLimitMb}MB e foram ignorados.`);
      });
    }

    if (validFiles.length > 0) {
      const file = validFiles[0];
      if (file.type.startsWith('image/') || file.type.startsWith('video/') || file.type.startsWith('audio/')) {
        setPreviewMedia({ url: URL.createObjectURL(file), type: file.type.split('/')[0], file });
      }
      setAttachments(validFiles);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      handleFiles(Array.from(e.target.files));
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
    if (previewMedia && index === 0) {
      URL.revokeObjectURL(previewMedia.url);
      setPreviewMedia(null);
    }
  };

  const handleSend = (e?: React.FormEvent) => {
    e?.preventDefault();
    if ((!messageInput.trim() && attachments.length === 0) || !selectedUserId || sendLockRef.current || sendMessageMutation.isPending) return;
    sendLockRef.current = true;
    const content = messageInput;
    const files = attachments;
    setMessageInput('');
    setAttachments([]);
    if (previewMedia) {
      URL.revokeObjectURL(previewMedia.url);
      setPreviewMedia(null);
    }
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.focus();
    }
    sendMessageMutation.mutate({ content, files }, {
      onSettled: () => {
        sendLockRef.current = false;
        setTimeout(() => {
          textareaRef.current?.focus();
        }, 10);
      }
    });
  };

  const selectedUser = users.find(u => u.id === selectedUserId);
  const filteredUsers = users
    .filter(u => u.id !== currentUser?.id)
    .filter(u => u.name.toLowerCase().includes(searchTerm.toLowerCase()));
  
  const isPinnedByMe = (m: Message) => {
    return (m.senderId === currentUser?.id && m.pinnedBySender) || 
           (m.receiverId === currentUser?.id && m.pinnedByReceiver);
  };

  const pinnedMessages = messages.filter(m => isPinnedByMe(m));

  return (
    <div className="flex flex-col w-full max-w-[1420px] 2xl:max-w-[1480px] mx-auto min-h-[calc(100vh-120px)] animate-in fade-in duration-500">
      <div className="shrink-0 mb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Recados</h1>
      </div>

      <div className="flex-1 flex flex-col justify-center my-auto w-full">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 h-[690px]">
        {/* Contatos */}
        <Card className={`md:col-span-4 lg:col-span-3 h-[690px] flex-col ${selectedUserId ? 'hidden md:flex' : 'flex'}`}>
          <CardHeader className="shrink-0 pb-3 border-b border-border bg-card">
            <CardTitle className="text-lg">Contatos</CardTitle>
            <div className="relative mt-2">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar usuário..."
                className="pl-8 text-foreground"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </CardHeader>
          <CardContent className="p-0 flex-1 overflow-y-auto min-h-[200px]">
            <div className="divide-y divide-border">
              {filteredUsers.map(u => {
                const unreadCount = unreadBySender[u.id] || 0;
                return (
                  <button
                    key={u.id}
                    onClick={() => {
                      if (isRecording) {
                        cancelRecording();
                      }
                      setSelectedUserId(u.id);
                      if (unreadCount > 0) {
                        messageService.markAsRead(u.id).then(() => {
                          queryClient.invalidateQueries({ queryKey: ['unreadMessagesCount'] });
                        }).catch(() => {});
                      }
                    }}
                    className={cn(
                      "w-full flex items-center gap-3 p-4 text-left transition-colors hover:bg-muted relative",
                      selectedUserId === u.id ? "bg-primary/10 border-l-4 border-l-primary" : "border-l-4 border-l-transparent",
                      unreadCount > 0 && selectedUserId !== u.id && "bg-rose-500/[0.04]"
                    )}
                  >
                    <div className="w-10 h-10 shrink-0">
                      <Avatar className="w-10 h-10">
                        <AvatarImage src={getAvatarUrl(u.avatar)} className="object-cover" />
                        <AvatarFallback className={`${getAvatarColor(u.name)} text-white`}>{u.name.charAt(0).toUpperCase()}</AvatarFallback>
                      </Avatar>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <h4 className={cn("text-sm truncate", unreadCount > 0 ? "font-bold text-foreground" : "font-semibold text-foreground")}>
                          {u.name}
                        </h4>
                        {unreadCount > 0 && (
                          <span className="shrink-0 px-1.5 py-0.2 text-[10px] font-bold bg-rose-500 text-white rounded-full min-w-[18px] text-center shadow-xs animate-in zoom-in-50">
                            {unreadCount}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground truncate">{u.profile?.name || u.role}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Chat */}
        <Card className={`md:col-span-8 lg:col-span-9 h-[690px] flex-col ${!selectedUserId ? 'hidden md:flex' : 'flex'}`}>
          {selectedUser ? (
            <>
              <CardHeader className="shrink-0 border-b border-border bg-card text-foreground flex flex-col py-3 px-4">
                <div className="flex flex-row items-center gap-4">
                  <button 
                    onClick={() => {
                      if (isRecording) {
                        cancelRecording();
                      }
                      setSelectedUserId(null);
                    }} 
                    className="md:hidden p-2 -ml-2 rounded-full hover:bg-muted text-foreground shrink-0"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <div className="w-10 h-10 shrink-0">
                    <Avatar className="w-10 h-10">
                      <AvatarImage src={getAvatarUrl(selectedUser.avatar)} className="object-cover" />
                      <AvatarFallback className={`${getAvatarColor(selectedUser.name)} text-white`}>{selectedUser.name.charAt(0).toUpperCase()}</AvatarFallback>
                    </Avatar>
                  </div>
                  <div className="flex-1">
                    <CardTitle className="text-lg">{selectedUser.name}</CardTitle>
                    <CardDescription className="text-xs text-muted-foreground">{selectedUser.profile?.name || selectedUser.role}</CardDescription>
                  </div>
                  <div className="w-fit shrink-0 overflow-x-hidden">
                    <AnimatedTabs
                      tabs={[
                        { id: 'all', label: 'Todos' },
                        { id: 'pinned', label: 'Fixados' }
                      ]}
                      activeTab={activeTab}
                      onChange={(id) => setActiveTab(id as 'all' | 'pinned')}
                      variant="segment"
                      size="sm"
                      layoutId="messages-filter-tabs"
                      className="w-[180px] shrink-0 overflow-x-hidden"
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent 
                className={`flex-1 overflow-y-auto p-4 flex flex-col gap-1.5 bg-muted/20 relative transition-colors min-h-[220px] ${isDragging ? 'bg-primary/5 border-2 border-dashed border-primary/50' : ''}`} 
                ref={scrollRef}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              >
                {isLoadingMessages ? (
                  <div className="flex-1 flex items-center justify-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">
                    Nenhum recado com {selectedUser.name}
                  </div>
                ) : (
                  (activeTab === 'all' ? messages : pinnedMessages).map((msg, index, array) => {
                    const isMine = msg.senderId === currentUser?.id;
                    const pinned = isPinnedByMe(msg);
                    const msgDate = new Date(msg.createdAt);
                    const prevMsgDate = index > 0 ? new Date(array[index - 1].createdAt) : null;
                    const showDateDivider = !prevMsgDate || msgDate.toDateString() !== prevMsgDate.toDateString();

                    const prevMsgSender = index > 0 ? array[index - 1].senderId : null;
                    const isFirstInGroup = prevMsgSender !== msg.senderId || showDateDivider;

                    return (
                      <React.Fragment key={msg.id}>
                        {showDateDivider && (
                          <div className="flex justify-center my-4 mt-6">
                            <span className="bg-muted px-3 py-1 rounded-full text-xs text-muted-foreground font-medium">
                              {format(msgDate, "dd 'de' MMMM", { locale: ptBR })}
                            </span>
                          </div>
                        )}
                        <div className={`flex flex-col max-w-[80%] group ${isMine ? 'self-end items-end' : 'self-start items-start'} ${isFirstInGroup ? 'mt-2' : ''}`}>
                          <div className={`group relative p-3 rounded-2xl text-sm whitespace-pre-wrap ${isMine ? 'bg-primary text-primary-foreground rounded-br-sm' : 'bg-card border border-border text-foreground rounded-bl-sm'}`}>
                            {msg.content}
                          
                          {msg.attachments && msg.attachments.length > 0 && (
                            <div className="flex flex-col gap-2 mt-2">
                              {msg.attachments.map((att, idx) => {
                                const ext = att.fileName.split('.').pop()?.toLowerCase() || '';
                                const isAudio = ['mp3', 'wav', 'ogg', 'm4a'].includes(ext) || att.fileName.startsWith('Audio_');
                                const isImage = ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext);
                                const isVideo = ['mp4', 'webm', 'ogg', 'mov'].includes(ext) && !isAudio;
                                const url = getFileUrl(att.fileUrl);
                                
                                if (isImage) {
                                  return (
                                    <div
                                      key={att.id || idx}
                                      onClick={() => setPreviewFile({ url: att.fileUrl, fileName: att.fileName, title: att.fileName })}
                                      className="relative group cursor-pointer overflow-hidden rounded-lg border border-border bg-background/50 max-w-sm"
                                    >
                                      <img src={url} alt={att.fileName} className="max-h-48 w-auto object-cover" />
                                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                        <Maximize2 className="text-white w-6 h-6" />
                                      </div>
                                    </div>
                                  );
                                }

                                if (isVideo) {
                                  return (
                                    <Dialog key={att.id || idx}>
                                      <DialogTrigger asChild>
                                        <div className="relative group cursor-pointer overflow-hidden rounded-lg border border-border bg-background/50 max-w-sm">
                                          <video src={url} className="max-h-48 w-auto object-cover" />
                                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                            <Maximize2 className="text-white w-6 h-6" />
                                          </div>
                                        </div>
                                      </DialogTrigger>
                                      <DialogContent className="max-w-4xl p-1 bg-transparent border-none shadow-none flex flex-col items-center justify-center">
                                        <div className="relative w-full flex justify-center">
                                          <video src={url} controls className="max-h-[85vh] w-auto object-contain rounded-md" />
                                        </div>
                                        <div className="absolute bottom-4 right-4 flex gap-2">
                                          <a href={`${url}?download=1&filename=${encodeURIComponent(att.fileName)}`} target="_blank" rel="noopener noreferrer" className="bg-background/80 hover:bg-background p-2 rounded-full text-foreground transition-colors">
                                            <Download className="w-5 h-5" />
                                          </a>
                                        </div>
                                      </DialogContent>
                                    </Dialog>
                                  );
                                }

                                if (isAudio) {
                                  return <AudioPlayer key={att.id || idx} src={url} fileName={att.fileName} />;
                                }

                                const isPdf = ext === 'pdf';

                                return (
                                  <div key={att.id || idx} className="flex items-center gap-2 bg-background/50 p-2 rounded-lg border border-border">
                                    <FileText className="w-5 h-5 text-muted-foreground shrink-0" />
                                    {isPdf ? (
                                      <span 
                                        onClick={() => setPreviewFile({ url: att.fileUrl, fileName: att.fileName, title: att.fileName })}
                                        className="text-sm hover:underline flex-1 truncate font-medium cursor-pointer text-primary"
                                        title={att.fileName}
                                      >
                                        {att.fileName}
                                      </span>
                                    ) : (
                                      <a href={url} target="_blank" rel="noopener noreferrer" className="text-sm hover:underline flex-1 truncate font-medium">
                                        {att.fileName}
                                      </a>
                                    )}
                                    {isPdf && (
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="h-7 w-7 text-muted-foreground hover:text-foreground shrink-0"
                                        onClick={() => setPreviewFile({ url: att.fileUrl, fileName: att.fileName, title: att.fileName })}
                                        title="Visualizar documento"
                                      >
                                        <Eye className="w-4 h-4" />
                                      </Button>
                                    )}
                                    <a href={`${url}?download=1&filename=${encodeURIComponent(att.fileName)}`} target="_blank" rel="noopener noreferrer" className="p-1 text-muted-foreground hover:text-foreground shrink-0 transition-colors" title="Baixar">
                                      <Download className="w-4 h-4" />
                                    </a>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          <button 
                            type="button"
                            disabled={pinAction.isLoading(msg.id)}
                            onClick={() =>
                              pinAction.run(msg.id, async () => {
                                try {
                                  await pinMessageMutation.mutateAsync(msg.id);
                                } catch {
                                  // Silencioso ou tratado pelo caller
                                }
                              })
                            }
                            className={`absolute top-1/2 -translate-y-1/2 p-1.5 rounded-full transition-opacity disabled:opacity-70 disabled:cursor-not-allowed ${isMine ? '-left-10' : '-right-10'} ${pinned || pinAction.isLoading(msg.id) ? 'opacity-100 text-warning bg-warning/10' : 'opacity-0 group-hover:opacity-100 text-muted-foreground hover:bg-muted'}`}
                            title={pinned ? "Desfixar recado" : "Fixar recado"}
                          >
                            {pinAction.isLoading(msg.id) ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Pin className={`w-4 h-4 ${pinned ? 'fill-current' : ''}`} />
                            )}
                          </button>
                        </div>
                        <div className="grid grid-rows-[0fr] group-hover:grid-rows-[1fr] transition-colors duration-200 opacity-0 group-hover:opacity-100">
                          <div className="overflow-hidden">
                            <div className="flex items-center gap-2 pt-1 px-1">
                              <span className="text-[10px] text-muted-foreground">
                                {format(msgDate, "HH:mm")}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </React.Fragment>
                  );
                })
                )}
                {activeTab === 'pinned' && pinnedMessages.length === 0 && (
                  <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground text-sm mt-8">
                    <Pin className="w-8 h-8 mb-2 opacity-20" />
                    Nenhum recado fixado com este contato.
                  </div>
                )}
              </CardContent>

              {/* Draft Attachments Preview */}
              {attachments.length > 0 && (
                <div className="p-4 bg-muted/30 border-t border-border flex gap-4 overflow-x-auto shrink-0">
                  {attachments.map((file, i) => {
                    const isImg = file.type.startsWith('image/');
                    const isAud = file.type.startsWith('audio/') || file.name.startsWith('Audio_');
                    const isVid = !isAud && (file.type.startsWith('video/') || file.name.endsWith('.webm'));
                    const previewUrl = (isImg || isVid) ? URL.createObjectURL(file) : null;
                    
                    return (
                      <div key={i} className="relative bg-card p-3 rounded-lg border border-border min-w-48 flex items-center justify-between group">
                        <div className="flex items-center gap-3 overflow-hidden">
                          {isImg ? (
                            <img src={previewUrl!} alt="Preview" className="w-10 h-10 object-cover rounded shrink-0" onLoad={() => URL.revokeObjectURL(previewUrl!)} />
                          ) : isVid ? (
                            <video src={previewUrl!} className="w-10 h-10 object-cover rounded shrink-0" onLoad={() => URL.revokeObjectURL(previewUrl!)} />
                          ) : isAud ? (
                            <div className="w-10 h-10 bg-primary/20 flex items-center justify-center rounded shrink-0 text-primary">
                              <Mic className="w-5 h-5"/>
                            </div>
                          ) : (
                            <FileText className="w-8 h-8 text-muted-foreground shrink-0" />
                          )}
                          <span className="text-xs truncate font-medium">{file.name}</span>
                        </div>
                        <button 
                          type="button" 
                          onClick={() => removeAttachment(i)}
                          className="text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity ml-2 shrink-0"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Message Input */}
              <div className="p-4 border-t border-border bg-card shrink-0">
                {isRecording ? (
                  <div className="flex items-center gap-2">
                    <div className="flex-1 min-h-[44px] flex items-center justify-between gap-3 px-3 py-1.5 bg-muted/60 border border-border rounded-lg animate-in fade-in duration-200">
                      {/* 1. Botão Parar / Descartar (não envia) */}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={cancelRecording}
                        className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0 h-9 w-9 cursor-pointer transition-colors"
                        title="Cancelar gravação (não enviar)"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>

                      {/* Timer e status */}
                      <div className="flex items-center gap-2.5 flex-1 min-w-0">
                        <span className={cn(
                          "w-2.5 h-2.5 rounded-full shrink-0",
                          isPaused ? "bg-amber-500" : "bg-destructive"
                        )} />
                        <span className="text-sm font-semibold tracking-wider tabular-nums text-foreground">
                          {format(new Date(recordingTime * 1000), "mm:ss")}
                        </span>
                        <span className="text-xs text-muted-foreground truncate hidden sm:inline">
                          {isPaused ? "• Em pausa" : "• Gravando áudio..."}
                        </span>
                      </div>

                      {/* 2. Botão Pausar / Retomar gravação */}
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={togglePauseRecording}
                        className={cn(
                          "h-9 w-9 shrink-0 transition-colors cursor-pointer",
                          isPaused ? "border-primary text-primary hover:bg-primary/10" : "text-foreground hover:bg-muted"
                        )}
                        title={isPaused ? "Retomar gravação" : "Pausar gravação"}
                      >
                        {isPaused ? <Mic className="w-4 h-4 text-primary" /> : <Pause className="w-4 h-4" />}
                      </Button>
                    </div>

                    {/* 3. Botão Enviar Áudio */}
                    <Button
                      type="button"
                      size="icon"
                      onClick={sendRecording}
                      className="h-11 w-11 shrink-0 bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer"
                      title="Enviar áudio"
                      loading={sendMessageMutation.isPending}
                    >
                      <Send className="w-4 h-4" />
                    </Button>
                  </div>
                ) : (
                  <form onSubmit={handleSend} className="flex items-end gap-2">
                    <input type="file" multiple className="hidden" ref={fileInputRef} onChange={handleFileSelect} />
                    <input type="file" multiple accept="image/*,video/*" className="hidden" ref={mediaInputRef} onChange={handleFileSelect} />
                    
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground mb-1 shrink-0">
                          <Paperclip className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start">
                        <DropdownMenuItem onClick={() => fileInputRef.current?.click()} className="cursor-pointer">
                          <FileIcon className="w-4 h-4 mr-2" />
                          Documento
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => mediaInputRef.current?.click()} className="cursor-pointer">
                          <ImageIcon className="w-4 h-4 mr-2" />
                          Foto / Vídeo
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>

                    <Textarea
                      ref={textareaRef}
                      placeholder="Escreva uma mensagem..."
                      value={messageInput}
                      onPaste={(e) => {
                        const html = e.clipboardData.getData('text/html');
                        if (html) {
                          e.preventDefault();
                          const formattedText = htmlToFormattedText(html);
                          
                          const target = e.target as HTMLTextAreaElement;
                          const start = target.selectionStart;
                          const end = target.selectionEnd;
                          const newValue = messageInput.substring(0, start) + formattedText + messageInput.substring(end);
                          
                          setMessageInput(newValue);
                          
                          setTimeout(() => {
                            target.selectionStart = target.selectionEnd = start + formattedText.length;
                            target.style.height = 'auto';
                            target.style.height = `${target.scrollHeight}px`;
                          }, 0);
                        } else if (e.clipboardData.files.length > 0) {
                          e.preventDefault();
                          handleFiles(Array.from(e.clipboardData.files));
                        }
                      }}
                      onChange={(e) => {
                        setMessageInput(e.target.value);
                        e.target.style.height = 'auto';
                        e.target.style.height = `${e.target.scrollHeight}px`;
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSend(e);
                          textareaRef.current?.focus();
                        }
                      }}
                      className="flex-1 resize-none min-h-[44px] max-h-32 scrollbar-none py-2.5"
                      rows={1}
                    />

                    {messageInput.trim() || attachments.length > 0 || sendMessageMutation.isPending ? (
                      <Button type="submit" size="icon" className="mb-1 shrink-0" loading={sendMessageMutation.isPending}>
                        <Send className="w-4 h-4" />
                      </Button>
                    ) : (
                      <Button 
                        type="button" 
                        size="icon" 
                        variant="default" 
                        onClick={startRecording}
                        disabled={sendMessageMutation.isPending}
                        className="mb-1 shrink-0 cursor-pointer"
                        title="Gravar áudio"
                      >
                        <Mic className="w-4 h-4" />
                      </Button>
                    )}
                  </form>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground p-6 text-center">
              <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
                <Send className="w-8 h-8 text-muted-foreground/50" />
              </div>
              <h3 className="font-medium text-foreground mb-1">Seus Recados</h3>
              <p className="text-sm">Selecione um contato ao lado para iniciar a conversa.</p>
            </div>
          )}
        </Card>
      </div>
      </div>

      {/* Visualizador Integrado de Mensagens (PDF / Imagem) */}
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
