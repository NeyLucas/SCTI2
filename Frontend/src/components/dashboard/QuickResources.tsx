import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Wifi, Lock, Server, Network, Link, Folder, Wrench, Smartphone, ScanLine, Laptop, ChevronRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAllPermissions } from '@/hooks/usePermissions';

export function QuickResources() {
  const navigate = useNavigate();
  const { checkPermission } = useAllPermissions();
  const hasInfra = checkPermission('wifis', 'view') || checkPermission('passwords', 'view') || checkPermission('network', 'view');
  const hasControle = checkPermission('devices', 'view') || checkPermission('collectors', 'view') || checkPermission('notebooks', 'view');
  const hasBiblioteca = checkPermission('links', 'view') || checkPermission('files', 'view') || checkPermission('tools', 'view');

  const defaultTab = hasInfra ? 'infra' : hasControle ? 'controle' : hasBiblioteca ? 'biblioteca' : '';
  const [activeTab, setActiveTab] = useState<'infra' | 'biblioteca' | 'controle' | ''>(defaultTab);

  useEffect(() => {
    if (!activeTab || 
       (activeTab === 'infra' && !hasInfra) || 
       (activeTab === 'controle' && !hasControle) || 
       (activeTab === 'biblioteca' && !hasBiblioteca)) {
      setActiveTab(defaultTab);
    }
  }, [hasInfra, hasControle, hasBiblioteca, activeTab, defaultTab]);

  if (!hasInfra && !hasControle && !hasBiblioteca) {
    return null;
  }

  return (
    <Card className="flex flex-col overflow-hidden h-[380px] xl:h-[416px] w-full border-border bg-card">
      <CardHeader className="pb-0 border-b border-border bg-card shrink-0">
        <div className="flex items-center justify-between mb-3">
          <CardTitle className="text-base font-semibold text-foreground">Recursos Úteis</CardTitle>
        </div>
        <div className="flex gap-5">
          {hasInfra && (
            <button 
              onClick={() => setActiveTab('infra')}
              className={`pb-2.5 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                activeTab === 'infra'
                  ? 'border-primary text-primary font-semibold'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              Infraestrutura
            </button>
          )}
          {hasControle && (
            <button 
              onClick={() => setActiveTab('controle')}
              className={`pb-2.5 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                activeTab === 'controle'
                  ? 'border-primary text-primary font-semibold'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              Controle
            </button>
          )}
          {hasBiblioteca && (
            <button 
              onClick={() => setActiveTab('biblioteca')}
              className={`pb-2.5 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                activeTab === 'biblioteca'
                  ? 'border-primary text-primary font-semibold'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              Biblioteca
            </button>
          )}
        </div>
      </CardHeader>
      <CardContent className="pt-3.5 overflow-y-auto flex-1">
        {activeTab === 'infra' && (
          <div className="space-y-2.5">
            {checkPermission('wifis', 'view') && (
              <button onClick={() => navigate('/wifi')} className="w-full flex items-center justify-between p-3 rounded-lg border border-border bg-card hover:bg-muted/50 transition-colors group cursor-pointer">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Wifi className="w-4 h-4" />
                  </div>
                  <div className="text-left">
                    <div className="font-medium text-sm text-foreground">Redes Wi-Fi</div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
              </button>
            )}
            {checkPermission('passwords', 'view') && (
              <button onClick={() => navigate('/senhas')} className="w-full flex items-center justify-between p-3 rounded-lg border border-border bg-card hover:bg-muted/50 transition-colors group cursor-pointer">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div className="text-left">
                    <div className="font-medium text-sm text-foreground">Senhas</div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
              </button>
            )}
            {checkPermission('network', 'view') && (
              <button onClick={() => navigate('/ips')} className="w-full flex items-center justify-between p-3 rounded-lg border border-border bg-card hover:bg-muted/50 transition-colors group cursor-pointer">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Server className="w-4 h-4" />
                  </div>
                  <div className="text-left">
                    <div className="font-medium text-sm text-foreground">Mapeamento IPs</div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
              </button>
            )}
            {checkPermission('network', 'view') && (
              <button onClick={() => navigate('/rede')} className="w-full flex items-center justify-between p-3 rounded-lg border border-border bg-card hover:bg-muted/50 transition-colors group cursor-pointer">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Network className="w-4 h-4" />
                  </div>
                  <div className="text-left">
                    <div className="font-medium text-sm text-foreground">Recursos de Rede</div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
              </button>
            )}
          </div>
        )}
        {activeTab === 'controle' && (
          <div className="space-y-2.5">
            {checkPermission('devices', 'view') && (
              <button onClick={() => navigate('/controle/celulares')} className="w-full flex items-center justify-between p-3 rounded-lg border border-border bg-card hover:bg-muted/50 transition-colors group cursor-pointer">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <div className="text-left">
                    <div className="font-medium text-sm text-foreground">Celulares & Tablets</div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
              </button>
            )}
            {checkPermission('collectors', 'view') && (
              <button onClick={() => navigate('/controle/coletores')} className="w-full flex items-center justify-between p-3 rounded-lg border border-border bg-card hover:bg-muted/50 transition-colors group cursor-pointer">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <ScanLine className="w-4 h-4" />
                  </div>
                  <div className="text-left">
                    <div className="font-medium text-sm text-foreground">Coletores</div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
              </button>
            )}
            {checkPermission('notebooks', 'view') && (
              <button onClick={() => navigate('/controle/notebooks')} className="w-full flex items-center justify-between p-3 rounded-lg border border-border bg-card hover:bg-muted/50 transition-colors group cursor-pointer">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Laptop className="w-4 h-4" />
                  </div>
                  <div className="text-left">
                    <div className="font-medium text-sm text-foreground">Computadores</div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
              </button>
            )}
          </div>
        )}
        {activeTab === 'biblioteca' && (
          <div className="space-y-2.5">
            {checkPermission('links', 'view') && (
              <button onClick={() => navigate('/links')} className="w-full flex items-center justify-between p-3 rounded-lg border border-border bg-card hover:bg-muted/50 transition-colors group cursor-pointer">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Link className="w-4 h-4" />
                  </div>
                  <div className="text-left">
                    <div className="font-medium text-sm text-foreground">Links Úteis</div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
              </button>
            )}
            {checkPermission('files', 'view') && (
              <button onClick={() => navigate('/arquivos')} className="w-full flex items-center justify-between p-3 rounded-lg border border-border bg-card hover:bg-muted/50 transition-colors group cursor-pointer">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Folder className="w-4 h-4" />
                  </div>
                  <div className="text-left">
                    <div className="font-medium text-sm text-foreground">Arquivos</div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
              </button>
            )}
            {checkPermission('tools', 'view') && (
              <button onClick={() => navigate('/ferramentas')} className="w-full flex items-center justify-between p-3 rounded-lg border border-border bg-card hover:bg-muted/50 transition-colors group cursor-pointer">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Wrench className="w-4 h-4" />
                  </div>
                  <div className="text-left">
                    <div className="font-medium text-sm text-foreground">Ferramentas</div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
              </button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
