import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Contract, contractService } from '@/services/contractService';
import { maskCurrency } from '@/lib/masks';
import { downloadFile, getAvatarColor, getAvatarUrl, cn } from '@/lib/utils';
import {
  Building2,
  Calendar,
  DollarSign,
  Download,
  FileText,
  FileSpreadsheet,
  FileCode,
  Tag,
  Hash,
  Clock,
  User,
  ShieldCheck,
  History
} from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface ContractDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  contract: Contract | null;
  onEdit?: (contract: Contract) => void;
}

function formatSafeDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '-';
  const clean = dateStr.split('T')[0];
  const [y, m, d] = clean.split('-');
  if (y && m && d) return `${d}/${m}/${y}`;
  return dateStr;
}

export function ContractDetailsModal({
  isOpen,
  onClose,
  contract,
  onEdit,
}: ContractDetailsModalProps) {
  if (!contract) return null;

  const handleDownload = async () => {
    if (!contract.fileUrl || !contract.fileName) return;
    await contractService.logDownload(contract.id);
    downloadFile(contract.fileUrl, contract.fileName);
  };

  const effStatus = contract.effectiveStatus || contract.status;

  const getStatusBadge = () => {
    switch (effStatus) {
      case 'ACTIVE':
        return (
          <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30">
            Vigente
          </Badge>
        );
      case 'EXPIRING':
        return (
          <Badge className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30 animate-pulse">
            Vence em breve
          </Badge>
        );
      case 'EXPIRED':
        return (
          <Badge className="bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30">
            Expirado
          </Badge>
        );
      case 'CANCELLED':
        return (
          <Badge variant="outline" className="text-muted-foreground">
            Cancelado
          </Badge>
        );
      default:
        return null;
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={open => !open && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
        {/* Cabeçalho do Modal */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b bg-muted/20">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              {getStatusBadge()}
              <Badge variant="secondary" className="font-semibold">
                {contract.billingCycle === 'YEARLY' ? 'Faturamento Anual' : 'Faturamento Mensal'}
              </Badge>
            </div>
            {contract.contractNumber && (
              <span className="text-xs font-mono font-bold text-muted-foreground bg-muted px-2 py-0.5 rounded">
                N° {contract.contractNumber}
              </span>
            )}
          </div>
          <DialogTitle className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Building2 className="w-5 h-5 text-primary shrink-0" />
            <span>{contract.title}</span>
          </DialogTitle>
        </DialogHeader>

        {/* Conteúdo com Scroll */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
          {/* Metadados Básicos */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-muted/30 border border-border">
            <div>
              <span className="text-[11px] font-medium text-muted-foreground block">Fornecedor</span>
              <span className="text-sm font-bold text-foreground block truncate" title={contract.provider}>
                {contract.provider}
              </span>
            </div>

            <div>
              <span className="text-[11px] font-medium text-muted-foreground block">Categoria</span>
              <span className="text-sm font-semibold text-foreground block">
                {contract.category || 'Geral'}
              </span>
            </div>

            <div>
              <span className="text-[11px] font-medium text-muted-foreground block">Cadastrado por</span>
              <div className="flex items-center gap-1.5 mt-0.5">
                {contract.createdBy ? (
                  <>
                    <Avatar className="w-5 h-5">
                      {contract.createdBy.avatar && (
                        <AvatarImage src={getAvatarUrl(contract.createdBy.avatar)} />
                      )}
                      <AvatarFallback className={cn('text-[9px] text-white', getAvatarColor(contract.createdBy.name))}>
                        {contract.createdBy.name.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-xs font-medium text-foreground truncate">
                      {contract.createdBy.name}
                    </span>
                  </>
                ) : (
                  <span className="text-xs text-muted-foreground">Sistema</span>
                )}
              </div>
            </div>
          </div>

          {/* Seção Financeira e Conversões Matemáticas */}
          <div className="p-4 rounded-xl border border-primary/20 bg-primary/[0.02] space-y-3">
            <div className="text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
              <DollarSign className="w-4 h-4" />
              <span>Demonstrativo de Custos & Conversão</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-background p-3 rounded-lg border border-border">
                <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                  Valor Base ({contract.billingCycle === 'YEARLY' ? 'Anual' : 'Mensal'})
                </span>
                <span className="text-lg font-black text-foreground">
                  {maskCurrency(contract.amount)}
                </span>
              </div>

              <div className="bg-background p-3 rounded-lg border border-border">
                <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                  Custo Mensal Real
                </span>
                <span className="text-lg font-black text-emerald-600 dark:text-emerald-400">
                  {maskCurrency(contract.monthlyAmount)}
                  <span className="text-[10px] font-normal text-muted-foreground ml-1">/mês</span>
                </span>
              </div>

              <div className="bg-background p-3 rounded-lg border border-border">
                <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                  Custo Anual Real
                </span>
                <span className="text-lg font-black text-primary">
                  {maskCurrency(contract.yearlyAmount)}
                  <span className="text-[10px] font-normal text-muted-foreground ml-1">/ano</span>
                </span>
              </div>
            </div>
          </div>

          {/* Vigência */}
          <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-muted/30 border border-border">
            <div className="flex items-start gap-2.5">
              <Calendar className="w-4 h-4 text-muted-foreground mt-0.5" />
              <div>
                <span className="text-[11px] font-medium text-muted-foreground block">Início da Vigência</span>
                <span className="text-sm font-semibold text-foreground">
                  {formatSafeDate(contract.startDate)}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-muted-foreground mt-0.5" />
              <div>
                <span className="text-[11px] font-medium text-muted-foreground block">Término da Vigência</span>
                <span className="text-sm font-semibold text-foreground">
                  {contract.endDate ? formatSafeDate(contract.endDate) : 'Tempo Indeterminado'}
                </span>
              </div>
            </div>
          </div>

          {/* Observações */}
          {contract.notes && (
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-foreground">Observações / Detalhes</span>
              <div className="p-3 rounded-lg border border-border bg-background text-xs text-muted-foreground leading-relaxed whitespace-pre-wrap">
                {contract.notes}
              </div>
            </div>
          )}

          {/* Documento Anexo */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-foreground">Documento do Contrato</span>
            {contract.fileUrl && contract.fileName ? (
              <div className="flex items-center justify-between p-3 rounded-xl border border-border bg-muted/40 hover:bg-muted/60 transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-foreground truncate" title={contract.fileName}>
                      {contract.fileName}
                    </p>
                    {contract.fileSize && (
                      <p className="text-[10px] text-muted-foreground">
                        {(contract.fileSize / (1024 * 1024)).toFixed(2)} MB • {contract.fileType || 'Documento'}
                      </p>
                    )}
                  </div>
                </div>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleDownload}
                  className="gap-1.5 shrink-0 text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  Baixar Anexo
                </Button>
              </div>
            ) : (
              <div className="p-4 rounded-xl border border-dashed border-border text-center text-xs text-muted-foreground bg-muted/10">
                Nenhum documento anexado a este contrato.
              </div>
            )}
          </div>

          {/* Histórico Recente de Auditoria do Contrato */}
          {contract.logs && contract.logs.length > 0 && (
            <div className="space-y-2 pt-2 border-t">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <History className="w-3.5 h-3.5" />
                <span>Histórico de Auditoria Deste Contrato</span>
              </div>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {contract.logs.map(log => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between text-[11px] p-2 rounded bg-muted/30 border border-border/50"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-primary">{log.action}</span>
                      <span className="text-muted-foreground">por {log.user?.name || 'Sistema'}</span>
                    </div>
                    <span className="text-[10px] text-muted-foreground font-mono">
                      {format(new Date(log.createdAt), 'dd/MM/yyyy HH:mm', { locale: ptBR })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="px-6 py-3 border-t bg-muted/20 gap-2.5">
          {onEdit && (
            <Button
              variant="outline"
              onClick={() => {
                onClose();
                onEdit(contract);
              }}
            >
              Editar Contrato
            </Button>
          )}
          <Button onClick={onClose}>Fechar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
