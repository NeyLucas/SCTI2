import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Wifi, Lock, Server, Network, Link, Folder, Wrench } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function QuickResources() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'infra' | 'biblioteca'>('infra');

  return (
    <Card className="lg:row-span-3 flex flex-col overflow-hidden h-[380px] lg:h-auto lg:min-h-0">
      <CardHeader className="pb-0 border-b border-border bg-primary text-primary-foreground shrink-0">
        <div className="flex items-center justify-between mb-4">
          <CardTitle className="text-base">Recursos Úteis</CardTitle>
        </div>
        <div className="flex gap-4">
          <button 
            onClick={() => setActiveTab('infra')}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors ${activeTab === 'infra' ? 'border-primary-foreground text-primary-foreground' : 'border-transparent text-primary-foreground/70 hover:text-primary-foreground'}`}
          >
            Infraestrutura
          </button>
          <button 
            onClick={() => setActiveTab('biblioteca')}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors ${activeTab === 'biblioteca' ? 'border-primary-foreground text-primary-foreground' : 'border-transparent text-primary-foreground/70 hover:text-primary-foreground'}`}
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
  );
}
