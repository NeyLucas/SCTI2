import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { AuditLog } from '@/services/contractService';
import { getAvatarColor, getAvatarUrl, cn } from '@/lib/utils';
import {
  History,
  Search,
  PlusCircle,
  Edit,
  Trash2,
  Download,
  Shield,
  Loader2,
  Calendar,
  Globe
} from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface ContractAuditLogsModalProps {
  isOpen: boolean;
  onClose: () => void;
  logs: AuditLog[];
  isLoading: boolean;
}

export function ContractAuditLogsModal({
  isOpen,
  onClose,
  logs,
  isLoading,
}: ContractAuditLogsModalProps) {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredLogs = logs.filter(log => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    const userName = log.user?.name?.toLowerCase() || '';
    const action = log.action.toLowerCase();
    const details = log.details?.toLowerCase() || '';
    const contractTitle = log.contract?.title?.toLowerCase() || '';
    const ip = log.ipAddress?.toLowerCase() || '';
    return (
      userName.includes(term) ||
      action.includes(term) ||
      details.includes(term) ||
      contractTitle.includes(term) ||
      ip.includes(term)
    );
  });

  const getActionBadge = (action: string) => {
    switch (action) {
      case 'CREATE':
        return (
          <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 gap-1">
            <PlusCircle className="w-3 h-3" />
            Criação
          </Badge>
        );
      case 'UPDATE':
        return (
          <Badge className="bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30 gap-1">
            <Edit className="w-3 h-3" />
            Edição
          </Badge>
        );
      case 'DELETE':
        return (
          <Badge className="bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30 gap-1">
            <Trash2 className="w-3 h-3" />
            Exclusão
          </Badge>
        );
      case 'DOWNLOAD':
        return (
          <Badge className="bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30 gap-1">
            <Download className="w-3 h-3" />
            Download
          </Badge>
        );
      default:
        return <Badge variant="outline">{action}</Badge>;
    }
  };

  const renderDetails = (detailsStr: string | null) => {
    if (!detailsStr) return <span className="text-muted-foreground">-</span>;
    try {
      const obj = JSON.parse(detailsStr);
      if (obj.updatedFields) {
        return (
          <span className="text-xs text-muted-foreground">
            Campos alterados: <strong className="text-foreground">{obj.updatedFields.join(', ')}</strong>
          </span>
        );
      }
      if (obj.title) {
        return (
          <span className="text-xs text-muted-foreground">
            Contrato: <strong className="text-foreground">{obj.title}</strong>
            {obj.provider && ` (${obj.provider})`}
          </span>
        );
      }
      if (obj.fileName) {
        return (
          <span className="text-xs text-muted-foreground">
            Arquivo baixado: <strong className="text-foreground">{obj.fileName}</strong>
          </span>
        );
      }
      return <span className="text-xs text-muted-foreground font-mono">{detailsStr}</span>;
    } catch {
      return <span className="text-xs text-muted-foreground">{detailsStr}</span>;
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={open => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-3 border-b bg-muted/20">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <DialogTitle className="text-lg font-bold flex items-center gap-2">
              <History className="w-5 h-5 text-primary" />
              Logs de Auditoria de Contratos
            </DialogTitle>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
              <Input
                placeholder="Buscar por usuário, ação..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="pl-9 h-9 text-xs"
              />
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-16 text-muted-foreground gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
              <span>Carregando trilha de auditoria...</span>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground text-sm">
              Nenhum registro de auditoria encontrado.
            </div>
          ) : (
            <div className="border rounded-xl overflow-hidden divide-y divide-border">
              {filteredLogs.map(log => (
                <div
                  key={log.id}
                  className="p-3.5 hover:bg-muted/30 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  {/* Usuário e Ação */}
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar className="w-8 h-8 shrink-0">
                      {log.user?.avatar && (
                        <AvatarImage src={getAvatarUrl(log.user.avatar)} />
                      )}
                      <AvatarFallback
                        className={cn(
                          'text-[10px] text-white',
                          getAvatarColor(log.user?.name || 'Sistema')
                        )}
                      >
                        {log.user?.name ? log.user.name.charAt(0) : 'S'}
                      </AvatarFallback>
                    </Avatar>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-foreground">
                          {log.user?.name || 'Usuário do Sistema'}
                        </span>
                        {getActionBadge(log.action)}
                      </div>
                      <div className="mt-0.5">{renderDetails(log.details)}</div>
                    </div>
                  </div>

                  {/* Data e IP */}
                  <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center text-muted-foreground shrink-0 text-[11px] font-mono">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-muted-foreground" />
                      {format(new Date(log.createdAt), 'dd/MM/yyyy HH:mm:ss', { locale: ptBR })}
                    </span>
                    {log.ipAddress && (
                      <span className="flex items-center gap-1 text-[10px] text-muted-foreground/80 mt-0.5">
                        <Globe className="w-3 h-3 text-muted-foreground/60" />
                        {log.ipAddress}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <DialogFooter className="px-6 py-3 border-t bg-muted/20">
          <Button onClick={onClose}>Fechar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
