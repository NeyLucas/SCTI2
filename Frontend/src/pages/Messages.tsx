import { Send, Search, Paperclip, MoreVertical, CheckCheck, ArrowLeft } from "lucide-react";
import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { MOCK_USERS, MOCK_DIRECT_MESSAGES } from "@/mocks/db";

export function Messages() {
  const location = useLocation();
  const [activeUserId, setActiveUserId] = useState<string | null>(location.state?.userId || null);
  const [messages, setMessages] = useState<Record<string, any>>(MOCK_DIRECT_MESSAGES);
  const [text, setText] = useState('');

  useEffect(() => {
    if (location.state?.userId) {
      setActiveUserId(location.state.userId);
    }
  }, [location.state?.userId]);

  const activeUser = activeUserId ? MOCK_USERS.find(u => u.id === activeUserId) : null;
  const currentMessages = activeUserId ? (messages[activeUserId] || []) : [];

  const handleSend = () => {
    if (!text.trim() || !activeUserId) return;
    const newMsg = {
      id: Date.now().toString(),
      senderId: '1', // Current user (Admin)
      text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    
    setMessages({
      ...messages,
      [activeUserId]: [...currentMessages, newMsg]
    });
    setText('');
  };

  return (
    <div className="h-[calc(100vh-8rem)] flex flex-col animate-in fade-in duration-500">
      <div className="mb-4">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Recados Diretos</h1>
      </div>

      <Card className="flex-1 flex overflow-hidden bg-card/50 shadow-sm border-border">
        {/* Sidebar de Contatos */}
        <div className={`w-full lg:w-80 border-r border-border flex flex-col bg-card shrink-0 ${activeUserId ? 'hidden lg:flex' : 'flex'}`}>
          <div className="p-4 border-b border-border">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Buscar colega..." className="pl-9 bg-muted/50 w-full" />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {MOCK_USERS.filter(u => u.id !== '1').map((user) => (
              <button 
                key={user.id}
                onClick={() => setActiveUserId(user.id)}
                className={`w-full flex items-center gap-3 p-3 rounded-lg text-left transition-colors ${activeUserId === user.id ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
              >
                <div className="relative">
                  <Avatar className="w-10 h-10">
                    <AvatarImage src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${user.name}`} />
                    <AvatarFallback>{user.name.charAt(0)}</AvatarFallback>
                  </Avatar>
                  {user.status === 'Ativo' && (
                    <span className="absolute bottom-0 right-0 w-3 h-3 bg-success border-2 border-card rounded-full"></span>
                  )}
                </div>
                <div className="flex-1 overflow-hidden">
                  <h4 className={`font-medium text-sm truncate ${activeUserId === user.id ? 'text-primary-foreground' : 'text-foreground'}`}>{user.name}</h4>
                  <p className={`text-xs truncate ${activeUserId === user.id ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>{user.role}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Área Principal do Chat */}
        <div className={`flex-1 flex-col min-w-0 bg-background/50 relative ${activeUserId ? 'flex' : 'hidden lg:flex'}`}>
          {activeUser ? (
            <>
              {/* Chat Header */}
              <div className="p-4 border-b border-border bg-card flex justify-between items-center z-10 shadow-sm">
                <div className="flex items-center gap-3">
                  <Button variant="ghost" size="icon" className="lg:hidden -ml-2" onClick={() => setActiveUserId(null)}>
                    <ArrowLeft className="w-5 h-5" />
                  </Button>
                  <Avatar className="w-10 h-10">
                    <AvatarImage src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${activeUser.name}`} />
                    <AvatarFallback>{activeUser.name.charAt(0)}</AvatarFallback>
                  </Avatar>
                  <div>
                    <h3 className="font-semibold text-sm">{activeUser.name}</h3>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-success inline-block"></span> Online
                    </p>
                  </div>
                </div>
                <Button variant="ghost" size="icon">
                  <MoreVertical className="w-4 h-4" />
                </Button>
              </div>
              
              {/* Chat Messages */}
              <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4">
                <div className="text-center">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground bg-muted px-2 py-1 rounded-full">Hoje</span>
                </div>
                
                {currentMessages.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-muted-foreground text-sm flex-col gap-2">
                    <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center text-2xl">👋</div>
                    <p>Diga olá para {activeUser.name}</p>
                  </div>
                ) : (
                  currentMessages.map((msg: any) => {
                    const isMe = msg.senderId === '1';
                    return (
                      <div key={msg.id} className={`flex gap-2 ${isMe ? 'flex-row-reverse' : ''}`}>
                        {!isMe && (
                          <Avatar className="w-8 h-8 shrink-0 mt-auto">
                            <AvatarImage src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${activeUser.name}`} />
                          </Avatar>
                        )}
                        <div className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} max-w-[85%] md:max-w-[70%]`}>
                          <div className={`px-4 py-2.5 rounded-2xl shadow-sm text-sm ${isMe ? 'bg-primary text-primary-foreground rounded-br-none' : 'bg-card border border-border text-foreground rounded-bl-none'}`}>
                            <p>{msg.text}</p>
                          </div>
                          <div className="flex items-center gap-1 mt-1 text-[10px] text-muted-foreground">
                            <span>{msg.time}</span>
                            {isMe && <CheckCheck className="w-3 h-3 text-success" />}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
              
              {/* Chat Input */}
              <div className="p-3 md:p-4 bg-card border-t border-border mt-auto">
                <div className="flex items-end gap-2 bg-background border border-input rounded-xl p-2 focus-within:ring-1 focus-within:ring-primary transition-all">
                  <Button variant="ghost" size="icon" className="shrink-0 text-muted-foreground hover:text-foreground hidden sm:flex">
                    <Paperclip className="w-5 h-5" />
                  </Button>
                  <textarea 
                    placeholder="Escreva seu recado..." 
                    className="flex-1 bg-transparent border-none focus:outline-none text-sm resize-none py-2 min-h-[40px] max-h-[120px]"
                    rows={1}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                  />
                  <Button size="icon" className="shrink-0 rounded-lg bg-primary hover:bg-primary-hover shadow-sm" onClick={handleSend} disabled={!text.trim()}>
                    <Send className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-muted-foreground">
              Selecione um contato para enviar um recado.
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
