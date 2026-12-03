import React, { useState } from 'react';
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
import { FilePreviewModal } from '@/components/common/FilePreviewModal';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import {
  Building2,
  Calendar,
  DollarSign,
  Download,
  FileText,
  Clock,
  Eye,
} from 'lucide-react';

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
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  const downloadAction = useAsyncAction(async () => {
    if (!contract?.fileUrl || !contract?.fileName) return;
    await contractService.logDownload(contract.id);
    downloadFile(contract.fileUrl, contract.fileName);
  });

  if (!contract) return null;

  const handleDownload = () => downloadAction.execute();

  const effStatus = contract.effectiveStatus || contract.status;

  const getStatusBadge = () => {
    switch (effStatus) {
      case 'ACTIVE':
        return (
          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30">
            Vigente
          </Badge>
        );
      case 'EXPIRING':
        return (
          <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30">
            Vence em breve
          </Badge>
        );
      case 'EXPIRED':
        return (
          <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30">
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
        <DialogHeader className="px-6 pt-5 pb-4 border-b border-border bg-card">
          <div className="flex items-center justify-between gap-2 mb-2 pr-6">
            <div className="flex items-center gap-2">
              {getStatusBadge()}
              <Badge variant="secondary" className="font-medium">
                {contract.billingCycle === 'YEARLY' ? 'Faturamento Anual' : 'Faturamento Mensal'}
              </Badge>
            </div>
            {contract.contractNumber && (
              <span className="text-xs font-medium text-muted-foreground bg-muted px-2 py-0.5 rounded tabular-nums">
                N° {contract.contractNumber}
              </span>
            )}
          </div>
          <DialogTitle className="text-lg font-semibold tracking-tight text-foreground flex items-center gap-2">
            <Building2 className="w-5 h-5 text-primary shrink-0" />
            <span>{contract.title}</span>
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Metadados Básicos */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-muted/30 border border-border">
            <div>
              <span className="text-xs font-medium text-muted-foreground block">Fornecedor</span>
              <span className="text-sm font-semibold text-foreground block truncate mt-0.5" title={contract.provider}>
                {contract.provider}
              </span>
            </div>

            <div>
              <span className="text-xs font-medium text-muted-foreground block">Categoria</span>
              <span className="text-sm font-semibold text-foreground block mt-0.5">
                {contract.category || 'Geral'}
              </span>
            </div>

            <div>
              <span className="text-xs font-medium text-muted-foreground block">Cadastrado por</span>
              <div className="flex items-center gap-1.5 mt-1">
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
          <div className="p-4 rounded-xl border border-primary/20 bg-primary/[0.03] space-y-3">
            <div className="text-xs font-semibold text-primary flex items-center gap-1.5">
              <DollarSign className="w-4 h-4" />
              <span>Demonstrativo de Custos e Conversão</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-background p-3 rounded-lg border border-border">
                <span className="text-xs font-medium text-muted-foreground block">
                  Valor Base
                </span>
                <span className="text-lg font-semibold text-foreground tabular-nums mt-0.5 block">
                  {maskCurrency(contract.amount)}
                </span>
              </div>

              <div className="bg-background p-3 rounded-lg border border-border">
                <span className="text-xs font-medium text-muted-foreground block">
                  Custo mensal real
                </span>
                <span className="text-lg font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5 block">
                  {maskCurrency(contract.monthlyAmount)}
                  <span className="text-xs font-normal text-muted-foreground ml-1">/mês</span>
                </span>
              </div>

              <div className="bg-background p-3 rounded-lg border border-border">
                <span className="text-xs font-medium text-muted-foreground block">
                  Custo anual real
                </span>
                <span className="text-lg font-semibold text-primary tabular-nums mt-0.5 block">
                  {maskCurrency(contract.yearlyAmount)}
                  <span className="text-xs font-normal text-muted-foreground ml-1">/ano</span>
                </span>
              </div>
            </div>
          </div>

          {/* Vigência */}
          <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-muted/30 border border-border">
            <div className="flex items-start gap-2.5">
              <Calendar className="w-4 h-4 text-muted-foreground mt-0.5" />
              <div>
                <span className="text-xs font-medium text-muted-foreground block">Início da vigência</span>
                <span className="text-sm font-semibold text-foreground tabular-nums">
                  {formatSafeDate(contract.startDate)}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-muted-foreground mt-0.5" />
              <div>
                <span className="text-xs font-medium text-muted-foreground block">Término da vigência</span>
                <span className="text-sm font-semibold text-foreground tabular-nums">
                  {contract.endDate ? formatSafeDate(contract.endDate) : 'Tempo Indeterminado'}
                </span>
              </div>
            </div>
          </div>

          {/* Observações */}
          {contract.notes && (
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-foreground">Observações</span>
              <div className="p-3 rounded-lg border border-border bg-background text-xs text-muted-foreground leading-relaxed whitespace-pre-wrap">
                {contract.notes}
              </div>
            </div>
          )}

          {/* Documento Anexo */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-foreground">Documento do Contrato</span>
            {contract.fileUrl && contract.fileName ? (
              <div className="flex items-center justify-between p-3 rounded-xl border border-border bg-muted/30 hover:bg-muted/50 transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate" title={contract.fileName}>
                      {contract.fileName}
                    </p>
                    {contract.fileSize && (
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {(contract.fileSize / (1024 * 1024)).toFixed(2)} MB • {contract.fileType || 'Documento'}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setIsPreviewOpen(true)}
                    className="h-8 text-xs gap-1.5"
                    title="Visualizar documento"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Visualizar</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleDownload}
                    loading={downloadAction.isLoading}
                    className="h-8 w-8 p-0"
                    title="Baixar"
                  >
                    <Download className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl border border-dashed border-border text-center text-xs text-muted-foreground bg-muted/10">
                Nenhum documento anexado a este contrato.
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="px-6 py-3.5 border-t border-border bg-muted/20 gap-2.5">
          {onEdit && (
            <Button
              variant="outline"
              onClick={() => {
                onClose();
                onEdit(contract);
              }}
            >
              Editar
            </Button>
          )}
          <Button onClick={onClose}>Fechar</Button>
        </DialogFooter>

        {/* Visualizador Integrado de Contrato (PDF / Imagem) */}
        <FilePreviewModal
          isOpen={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          url={contract.fileUrl}
          fileName={contract.fileName || 'contrato.pdf'}
          title={`Contrato · ${contract.title}`}
          fileSize={contract.fileSize}
          onDownload={handleDownload}
        />
      </DialogContent>
    </Dialog>
  );
}
