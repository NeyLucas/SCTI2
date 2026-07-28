import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { useAuth } from '@/store/useAuth';
import { api } from '@/lib/api';
import { messageService, Message } from '@/services/messageService';
import { getSocket } from '@/lib/socket';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { htmlToFormattedText } from '@/lib/pasteHtmlToText';
import { Pin, Send, Search, Paperclip, X, FileText, Download } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface User {
  id: string;
  name: string;
  role: string;
}

export function Messages() {
  const { user: currentUser } = useAuth();
  const location = useLocation();
  const queryClient = useQueryClient();
  
  const [selectedUserId, setSelectedUserId] = useState<string | null>(location.state?.userId || null);
  const [messageInput, setMessageInput] = useState('');
  const [attachments, setAttachments] = useState<File[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'all'|'pinned'>('all');
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { data: users = [] } = useQuery<User[]>({
    queryKey: ['users'],
    queryFn: async () => {
      const response = await api.get('/users');
      return response.data.users || response.data;
    }
  });

  const { data: messages = [], isLoading: isLoadingMessages } = useQuery<Message[]>({
    queryKey: ['messages', selectedUserId],
    queryFn: () => messageService.getMessages(selectedUserId!),
    enabled: !!selectedUserId
  });

  const sendMessageMutation = useMutation({
    mutationFn: (data: { content: string, files: File[] }) => messageService.sendMessage(selectedUserId!, data.content, data.files),
    onSuccess: (newMessage) => {
      setMessageInput('');
      setAttachments([]);
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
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
    socket.on('messagePinned', handlePinnedMessage);

    return () => {
      socket.off('newMessage', handleNewMessage);
      socket.off('messagePinned', handlePinnedMessage);
    };
  }, [currentUser?.id, selectedUserId, queryClient]);

  useEffect(() => {
    if (!isLoadingMessages && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [isLoadingMessages, messages]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if ((!messageInput.trim() && attachments.length === 0) || !selectedUserId) return;
    sendMessageMutation.mutate({ content: messageInput, files: attachments });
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
    <div className="h-full flex flex-col min-h-0 animate-in fade-in duration-500">
      <div className="shrink-0 mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Recados</h1>
        <p className="text-muted-foreground mt-2">Chat temporário e mensagens fixadas.</p>
      </div>

      <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Contatos */}
        <Card className="md:col-span-4 lg:col-span-3 flex flex-col h-[400px] md:h-full min-h-0">
          <CardHeader className="shrink-0 pb-3 border-b border-border">
            <CardTitle className="text-lg">Contatos</CardTitle>
            <div className="relative mt-2">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar usuário..."
                className="pl-8"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </CardHeader>
          <CardContent className="p-0 flex-1 overflow-y-auto">
            <div className="divide-y divide-border">
              {filteredUsers.map(u => (
                <button
                  key={u.id}
                  onClick={() => setSelectedUserId(u.id)}
                  className={`w-full flex items-center gap-3 p-4 text-left transition-colors hover:bg-muted ${selectedUserId === u.id ? 'bg-primary/10 border-l-4 border-l-primary' : 'border-l-4 border-l-transparent'}`}
                >
                  <div className="w-10 h-10 rounded-full overflow-hidden bg-muted shrink-0">
                    <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${u.name}`} alt={u.name} />
                  </div>
                  <div className="flex-1 overflow-hidden">
                    <h4 className="font-semibold text-sm text-foreground truncate">{u.name}</h4>
                    <p className="text-xs text-muted-foreground truncate">{u.role}</p>
                  </div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Chat */}
        <Card className="md:col-span-8 lg:col-span-9 flex flex-col h-[500px] md:h-full min-h-0">
          {selectedUser ? (
            <>
              <CardHeader className="shrink-0 border-b border-border bg-card flex flex-col py-3 px-4">
                <div className="flex flex-row items-center gap-4">
                  <div className="w-10 h-10 rounded-full overflow-hidden bg-muted shrink-0">
                    <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${selectedUser.name}`} alt={selectedUser.name} />
                  </div>
                  <div className="flex-1">
                    <CardTitle className="text-lg">{selectedUser.name}</CardTitle>
                    <CardDescription>{selectedUser.role}</CardDescription>
                  </div>
                  <div className="w-[300px] flex p-1 bg-muted rounded-lg shadow-sm border border-border">
                    <button 
                      onClick={() => setActiveTab('all')} 
                      className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-colors ${activeTab === 'all' ? 'bg-primary/10 text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                    >
                      Todos
                    </button>
                    <button 
                      onClick={() => setActiveTab('pinned')} 
                      className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-colors ${activeTab === 'pinned' ? 'bg-primary/10 text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                    >
                      Fixados
                    </button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex-1 overflow-y-auto p-4 flex flex-col gap-1.5 bg-muted/20 relative" ref={scrollRef}>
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
                            <div className="mt-2 flex flex-col gap-1">
                              {msg.attachments.map(att => (
                                <a
                                  key={att.id}
                                  href={`http://localhost:3000${att.fileUrl}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={`flex items-center gap-2 p-2 rounded-md text-xs transition-colors ${isMine ? 'bg-primary-foreground/10 hover:bg-primary-foreground/20' : 'bg-muted hover:bg-muted/80'}`}
                                >
                                  <FileText className="w-3 h-3" />
                                  <span className="truncate max-w-[150px]">{att.fileName}</span>
                                  <Download className="w-3 h-3 ml-auto opacity-50" />
                                </a>
                              ))}
                            </div>
                          )}

                          <button 
                            onClick={() => pinMessageMutation.mutate(msg.id)}
                            className={`absolute top-1/2 -translate-y-1/2 p-1.5 rounded-full transition-opacity ${isMine ? '-left-10' : '-right-10'} ${pinned ? 'opacity-100 text-warning bg-warning/10' : 'opacity-0 group-hover:opacity-100 text-muted-foreground hover:bg-muted'}`}
                            title={pinned ? "Desfixar recado" : "Fixar recado (impede exclusão automática)"}
                          >
                            <Pin className={`w-4 h-4 ${pinned ? 'fill-current' : ''}`} />
                          </button>
                        </div>
                        <div className="grid grid-rows-[0fr] group-hover:grid-rows-[1fr] transition-all duration-200 opacity-0 group-hover:opacity-100">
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
              <div className="shrink-0 p-4 border-t border-border bg-card">
                {attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-3">
                    {attachments.map((file, idx) => (
                      <div key={idx} className="flex items-center gap-1 bg-muted px-2 py-1 rounded-md text-xs">
                        <FileText className="w-3 h-3" />
                        <span className="truncate max-w-[100px]">{file.name}</span>
                        <button type="button" onClick={() => setAttachments(prev => prev.filter((_, i) => i !== idx))} className="text-muted-foreground hover:text-destructive ml-1">
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <form onSubmit={handleSend} className="flex gap-2 items-center">
                  <label className="cursor-pointer p-2 text-muted-foreground hover:text-primary transition-colors bg-muted rounded-md shrink-0">
                    <input 
                      type="file" 
                      multiple 
                      className="hidden" 
                      onChange={(e) => {
                        if (e.target.files) {
                          setAttachments(prev => [...prev, ...Array.from(e.target.files!)]);
                        }
                      }} 
                    />
                    <Paperclip className="w-4 h-4" />
                  </label>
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
                      }
                    }}
                    className="flex-1 resize-none min-h-[44px] max-h-32 scrollbar-none py-2.5"
                    rows={1}
                    disabled={sendMessageMutation.isPending}
                  />
                  <Button type="submit" size="icon" disabled={(!messageInput.trim() && attachments.length === 0) || sendMessageMutation.isPending}>
                    <Send className="w-4 h-4" />
                  </Button>
                </form>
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
  );
}
