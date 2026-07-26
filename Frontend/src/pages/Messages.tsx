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
import { Pin, Send, Search } from 'lucide-react';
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
  const [searchTerm, setSearchTerm] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data: users = [] } = useQuery<User[]>({
    queryKey: ['users'],
    queryFn: async () => {
      const response = await api.get('/users');
      return response.data.users.filter((u: User) => u.id !== currentUser?.id);
    }
  });

  const { data: messages = [], isLoading: isLoadingMessages } = useQuery<Message[]>({
    queryKey: ['messages', selectedUserId],
    queryFn: () => messageService.getMessages(selectedUserId!),
    enabled: !!selectedUserId
  });

  const sendMessageMutation = useMutation({
    mutationFn: (content: string) => messageService.sendMessage(selectedUserId!, content),
    onSuccess: (newMessage) => {
      setMessageInput('');
      queryClient.setQueryData(['messages', selectedUserId], (old: Message[] = []) => [...old, newMessage]);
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
    if (!messageInput.trim() || !selectedUserId) return;
    sendMessageMutation.mutate(messageInput);
  };

  const selectedUser = users.find(u => u.id === selectedUserId);
  const filteredUsers = users.filter(u => u.name.toLowerCase().includes(searchTerm.toLowerCase()));
  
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
                  className={`w-full flex items-center gap-3 p-4 text-left transition-colors hover:bg-muted ${selectedUserId === u.id ? 'bg-primary/10 border-l-4 border-primary' : 'border-l-4 border-transparent'}`}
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
        <Card className="md:col-span-8 lg:col-span-6 flex flex-col h-[500px] md:h-full min-h-0">
          {selectedUser ? (
            <>
              <CardHeader className="shrink-0 border-b border-border bg-card flex flex-row items-center gap-4 py-4">
                <div className="w-10 h-10 rounded-full overflow-hidden bg-muted shrink-0">
                  <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${selectedUser.name}`} alt={selectedUser.name} />
                </div>
                <div>
                  <CardTitle className="text-lg">{selectedUser.name}</CardTitle>
                  <CardDescription>{selectedUser.role}</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="flex-1 overflow-y-auto p-4 flex flex-col gap-4 bg-muted/20" ref={scrollRef}>
                {isLoadingMessages ? (
                  <div className="flex-1 flex items-center justify-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">
                    Nenhum recado com {selectedUser.name}
                  </div>
                ) : (
                  messages.map(msg => {
                    const isMine = msg.senderId === currentUser?.id;
                    const pinned = isPinnedByMe(msg);
                    return (
                      <div key={msg.id} className={`flex flex-col max-w-[80%] ${isMine ? 'self-end items-end' : 'self-start items-start'}`}>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[10px] text-muted-foreground">
                            {format(new Date(msg.createdAt), "dd/MM HH:mm", { locale: ptBR })}
                          </span>
                        </div>
                        <div className={`group relative p-3 rounded-2xl text-sm ${isMine ? 'bg-primary text-primary-foreground rounded-br-sm' : 'bg-card border border-border text-foreground rounded-bl-sm'}`}>
                          {msg.content}
                          
                          <button 
                            onClick={() => pinMessageMutation.mutate(msg.id)}
                            className={`absolute top-1/2 -translate-y-1/2 p-1.5 rounded-full transition-opacity ${isMine ? '-left-10' : '-right-10'} ${pinned ? 'opacity-100 text-warning bg-warning/10' : 'opacity-0 group-hover:opacity-100 text-muted-foreground hover:bg-muted'}`}
                            title={pinned ? "Desfixar recado" : "Fixar recado (impede exclusão automática)"}
                          >
                            <Pin className={`w-4 h-4 ${pinned ? 'fill-current' : ''}`} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
              <div className="shrink-0 p-4 border-t border-border bg-card">
                <form onSubmit={handleSend} className="flex gap-2">
                  <Input 
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    placeholder="Digite seu recado..."
                    className="flex-1"
                    disabled={sendMessageMutation.isPending}
                  />
                  <Button type="submit" disabled={!messageInput.trim() || sendMessageMutation.isPending}>
                    <Send className="w-4 h-4 mr-2" />
                    Enviar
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

        {/* Mensagens Fixadas */}
        <Card className="md:col-span-12 lg:col-span-3 flex flex-col h-[400px] md:h-[300px] lg:h-full min-h-0 bg-warning/5 border-warning/20">
          <CardHeader className="shrink-0 pb-3 border-b border-warning/20">
            <CardTitle className="text-lg flex items-center gap-2 text-warning-foreground">
              <Pin className="w-5 h-5 fill-warning text-warning" />
              Fixados
            </CardTitle>
            <CardDescription className="text-xs text-warning-foreground/80">
              Recados aqui não serão apagados automaticamente.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0 flex-1 overflow-y-auto">
            <div className="divide-y divide-warning/10">
              {!selectedUser ? (
                <div className="p-6 text-center text-sm text-warning-foreground/70">
                  Selecione um contato para ver os recados fixados.
                </div>
              ) : pinnedMessages.length === 0 ? (
                <div className="p-6 text-center text-sm text-warning-foreground/70">
                  Nenhum recado fixado com este contato.
                </div>
              ) : (
                pinnedMessages.map(msg => {
                  const isMine = msg.senderId === currentUser?.id;
                  return (
                    <div key={msg.id} className="p-4 hover:bg-warning/10 transition-colors group relative">
                      <div className="flex justify-between items-start mb-1">
                        <span className="text-xs font-semibold text-warning-foreground">
                          {isMine ? 'Você enviou:' : `${selectedUser.name} enviou:`}
                        </span>
                        <span className="text-[10px] text-warning-foreground/70">
                          {format(new Date(msg.createdAt), "dd/MM", { locale: ptBR })}
                        </span>
                      </div>
                      <p className="text-sm text-warning-foreground/90 line-clamp-3">
                        {msg.content}
                      </p>
                      <button 
                        onClick={() => pinMessageMutation.mutate(msg.id)}
                        className="absolute right-2 bottom-2 opacity-0 group-hover:opacity-100 p-1 rounded-md hover:bg-warning/20 text-warning transition-all text-xs flex items-center gap-1"
                      >
                        <Pin className="w-3 h-3" />
                        Desfixar
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>

      </div>
    </div>
  );
}
