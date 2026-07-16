import { useState } from 'react';
import { CheckSquare, AlertTriangle, FileText, Wifi, Lock, Server, Network, Send, BellRing, PackageSearch, Link, Folder, Wrench } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MOCK_NOTICES, MOCK_TASKS, MOCK_REMINDERS, MOCK_USERS, MOCK_INVENTORY } from "@/mocks/db";

export function Dashboard() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'infra' | 'biblioteca'>('infra');
  const activeNotices = MOCK_NOTICES.filter(n => n.active);
  const totalInventoryItems = MOCK_INVENTORY.reduce((acc, item) => acc + item.quantityAvailable + item.quantityDefective, 0);

  const getPriorityColor = (priority: string) => {
    switch(priority) {
      case 'high': return 'bg-destructive/10 text-destructive';
      case 'medium': return 'bg-warning/10 text-warning';
      case 'low': return 'bg-success/10 text-success';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 flex flex-col lg:h-[calc(100vh-6rem)] lg:min-h-[700px]">
      <div className="shrink-0">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Dashboard</h1>
        <p className="text-muted-foreground mt-2">Visão geral da infraestrutura e atividades.</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-12 flex-1 xl:min-h-0">
        {/* Painel de Avisos em Destaque - Ocupa 7 colunas */}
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
          <CardContent className="p-0 flex-1 overflow-y-auto">
            <div className="divide-y divide-border">
              {activeNotices.slice(0, 4).map(notice => (
                <div key={notice.id} className="p-4 sm:p-5 hover:bg-muted/50 transition-colors">
                  <div className="flex justify-between items-start gap-4 mb-2">
                    <h4 className="font-semibold text-foreground text-sm sm:text-base leading-tight">{notice.title}</h4>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider shrink-0 ${getPriorityColor(notice.priority)}`}>
                      {notice.priority === 'high' ? 'Importante' : notice.priority === 'medium' ? 'Médio' : 'Baixo'}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-muted-foreground mb-3 leading-relaxed">{notice.content}</p>
                  <div className="flex items-center gap-2 text-[10px] text-muted-foreground font-mono">
                    <span>{notice.author}</span>
                    <span>•</span>
                    <span>{format(parseISO(notice.date), "dd MMM, HH:mm", { locale: ptBR })}</span>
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

        {/* Recursos de Infra e Recados Rápidos */}
        <div className="col-span-12 lg:col-span-5 xl:col-span-3 flex flex-col lg:grid lg:grid-rows-5 gap-5 lg:h-[600px] xl:h-full xl:min-h-0">
          <Card className="lg:row-span-3 flex flex-col overflow-hidden h-[380px] lg:h-auto lg:min-h-0">
            <CardHeader className="pb-0 border-b border-border shrink-0">
              <div className="flex items-center justify-between mb-4">
                <CardTitle className="text-base">Recursos Úteis</CardTitle>
              </div>
              <div className="flex gap-4">
                <button 
                  onClick={() => setActiveTab('infra')}
                  className={`pb-3 text-sm font-medium border-b-2 transition-colors ${activeTab === 'infra' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
                >
                  Infraestrutura
                </button>
                <button 
                  onClick={() => setActiveTab('biblioteca')}
                  className={`pb-3 text-sm font-medium border-b-2 transition-colors ${activeTab === 'biblioteca' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
                >
                  Biblioteca
                </button>
              </div>
            </CardHeader>
            <CardContent className="pt-4 overflow-y-auto flex-1">
              {activeTab === 'infra' && (
                <div className="space-y-3 animate-in fade-in slide-in-from-right-4 duration-300">
                  <button onClick={() => navigate('/wifi')} className="w-full flex items-center justify-between p-3 rounded-xl border border-border bg-card hover:bg-muted transition-colors group">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Wifi className="w-4 h-4" />
                      </div>
                      <div className="text-left">
                        <div className="font-semibold text-sm">Redes Wi-Fi</div>
                      </div>
                    </div>
                  </button>

                  <button onClick={() => navigate('/senhas')} className="w-full flex items-center justify-between p-3 rounded-xl border border-border bg-card hover:bg-muted transition-colors group">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-warning/10 text-warning flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Lock className="w-4 h-4" />
                      </div>
                      <div className="text-left">
                        <div className="font-semibold text-sm">Senhas</div>
                      </div>
                    </div>
                  </button>

                  <button onClick={() => navigate('/ips')} className="w-full flex items-center justify-between p-3 rounded-xl border border-border bg-card hover:bg-muted transition-colors group">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-success/10 text-success flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Server className="w-4 h-4" />
                      </div>
                      <div className="text-left">
                        <div className="font-semibold text-sm">Mapeamento IPs</div>
                      </div>
                    </div>
                  </button>

                  <button onClick={() => navigate('/rede')} className="w-full flex items-center justify-between p-3 rounded-xl border border-border bg-card hover:bg-muted transition-colors group">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-500 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Network className="w-4 h-4" />
                      </div>
                      <div className="text-left">
                        <div className="font-semibold text-sm">Recursos de Rede</div>
                      </div>
                    </div>
                  </button>
                </div>
              )}
              {activeTab === 'biblioteca' && (
                <div className="space-y-3 animate-in fade-in slide-in-from-left-4 duration-300">
                  <button onClick={() => navigate('/links')} className="w-full flex items-center justify-between p-3 rounded-xl border border-border bg-card hover:bg-muted transition-colors group">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-purple-500/10 text-purple-500 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Link className="w-4 h-4" />
                      </div>
                      <div className="text-left">
                        <div className="font-semibold text-sm">Links Úteis</div>
                      </div>
                    </div>
                  </button>
                  <button onClick={() => navigate('/arquivos')} className="w-full flex items-center justify-between p-3 rounded-xl border border-border bg-card hover:bg-muted transition-colors group">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-500 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Folder className="w-4 h-4" />
                      </div>
                      <div className="text-left">
                        <div className="font-semibold text-sm">Arquivos</div>
                      </div>
                    </div>
                  </button>
                  <button onClick={() => navigate('/ferramentas')} className="w-full flex items-center justify-between p-3 rounded-xl border border-border bg-card hover:bg-muted transition-colors group">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Wrench className="w-4 h-4" />
                      </div>
                      <div className="text-left">
                        <div className="font-semibold text-sm">Ferramentas</div>
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="lg:row-span-2 relative overflow-hidden flex flex-col h-[350px] md:h-[400px] lg:h-auto lg:min-h-0">
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 blur-3xl -mr-10 -mt-10"></div>
            <CardHeader className="pb-3 relative z-10 border-b border-border shrink-0">
              <CardTitle className="text-base">Recado Rápido</CardTitle>
              <CardDescription className="text-xs">Selecione um contato.</CardDescription>
            </CardHeader>
            <CardContent className="relative z-10 pt-4 space-y-2 overflow-y-auto flex-1">
              {MOCK_USERS.filter(u => u.id !== '1').map(user => (
                <button
                  key={user.id}
                  onClick={() => navigate('/recados', { state: { userId: user.id } })}
                  className="w-full flex items-center gap-3 p-2 rounded-lg text-left transition-colors hover:bg-muted border border-transparent hover:border-border"
                >
                  <div className="w-8 h-8 rounded-full overflow-hidden bg-muted flex-shrink-0">
                    <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${user.name}`} alt={user.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 overflow-hidden min-w-0">
                    <h4 className="font-medium text-sm text-foreground truncate">{user.name}</h4>
                    <p className="text-[10px] text-muted-foreground truncate">{user.role}</p>
                  </div>
                  <Send className="w-4 h-4 text-muted-foreground opacity-50 shrink-0" />
                </button>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Small Cards - Ocupa 2 colunas */}
        <div className="col-span-12 xl:col-span-2 grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-1 xl:grid-rows-4 gap-5 xl:h-full xl:min-h-0">
          <Card className="relative overflow-hidden flex flex-col justify-center cursor-pointer hover:border-primary transition-colors" onClick={() => navigate('/tarefas')}>
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 blur-3xl -mr-10 -mt-10"></div>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 relative z-10 gap-1">
              <CardTitle className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold truncate">Tarefas</CardTitle>
              <div className="w-7 h-7 rounded-lg bg-primary/20 flex items-center justify-center text-primary shrink-0">
                <CheckSquare className="h-3.5 w-3.5" />
              </div>
            </CardHeader>
            <CardContent className="relative z-10 pb-4">
              <div className="text-3xl font-black tracking-tighter">{MOCK_TASKS.filter(t => t.status !== 'done').length}</div>
              <p className="text-[10px] text-muted-foreground mt-0.5 truncate">Na fila de atendimento</p>
            </CardContent>
          </Card>

          <Card className="relative overflow-hidden flex flex-col justify-center cursor-pointer hover:border-warning transition-colors" onClick={() => navigate('/lembretes')}>
            <div className="absolute top-0 right-0 w-32 h-32 bg-warning/10 blur-3xl -mr-10 -mt-10"></div>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 relative z-10 gap-1">
              <CardTitle className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold truncate">Lembretes</CardTitle>
              <div className="w-7 h-7 rounded-lg bg-warning/20 flex items-center justify-center text-warning shrink-0">
                <BellRing className="h-3.5 w-3.5" />
              </div>
            </CardHeader>
            <CardContent className="relative z-10 pb-4">
              <div className="text-3xl font-black tracking-tighter">{MOCK_REMINDERS.filter(r => !r.done).length}</div>
              <p className="text-[10px] text-muted-foreground mt-0.5 truncate">Lembretes ativos</p>
            </CardContent>
          </Card>

          <Card className="relative overflow-hidden flex flex-col justify-center cursor-pointer hover:border-success transition-colors" onClick={() => navigate('/conhecimento')}>
            <div className="absolute top-0 right-0 w-32 h-32 bg-success/10 blur-3xl -mr-10 -mt-10"></div>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 relative z-10 gap-1">
              <CardTitle className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold truncate">Artigos</CardTitle>
              <div className="w-7 h-7 rounded-lg bg-success/20 flex items-center justify-center text-success shrink-0">
                <FileText className="h-3.5 w-3.5" />
              </div>
            </CardHeader>
            <CardContent className="relative z-10 pb-4">
              <div className="text-3xl font-black tracking-tighter">42</div>
              <p className="text-[10px] text-muted-foreground mt-0.5 truncate">Base de conhecimento</p>
            </CardContent>
          </Card>

          <Card className="relative overflow-hidden flex flex-col justify-center cursor-pointer hover:border-blue-500 transition-colors" onClick={() => navigate('/inventario')}>
            <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 blur-3xl -mr-10 -mt-10"></div>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 relative z-10 gap-1">
              <CardTitle className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold truncate">Inventário</CardTitle>
              <div className="w-7 h-7 rounded-lg bg-blue-500/20 flex items-center justify-center text-blue-500 shrink-0">
                <PackageSearch className="h-3.5 w-3.5" />
              </div>
            </CardHeader>
            <CardContent className="relative z-10 pb-4">
              <div className="text-3xl font-black tracking-tighter">{totalInventoryItems}</div>
              <p className="text-[10px] text-muted-foreground mt-0.5 truncate">Equipamentos</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}


