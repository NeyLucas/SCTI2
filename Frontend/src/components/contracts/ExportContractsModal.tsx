import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { FileText, Sheet, Download, Check, Loader2, Eye } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface ExportContractsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExport: (format: 'pdf' | 'excel') => Promise<void>;
  filteredCount: number;
  currentFiltersSummary: string;
}

export function ExportContractsModal({
  isOpen,
  onClose,
  onExport,
  filteredCount,
  currentFiltersSummary,
}: ExportContractsModalProps) {
  const [selectedFormat, setSelectedFormat] = useState<'pdf' | 'excel'>('pdf');
  const [isExporting, setIsExporting] = useState(false);

  const handleExecuteExport = async () => {
    try {
      setIsExporting(true);
      await onExport(selectedFormat);
      if (selectedFormat === 'excel') {
        toast.success('Planilha de Contratos em Excel gerada com sucesso!');
      }
      onClose();
    } catch (error: any) {
      console.error(error);
      toast.error(error?.message || 'Erro ao gerar exportação de contratos.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !isExporting && onClose()}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle>Exportar Contratos de TI</DialogTitle>
              <DialogDescription className="sr-only">
                Exporte os contratos em formato PDF ou planilha Excel
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label className="text-xs font-medium text-muted-foreground">
              Formato do documento
            </Label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setSelectedFormat('pdf')}
                className={cn(
                  'p-3 rounded-lg border text-left flex items-center justify-between transition-colors relative cursor-pointer',
                  selectedFormat === 'pdf'
                    ? 'border-primary bg-primary/5 text-foreground font-semibold'
                    : 'border-border hover:bg-muted/50 text-muted-foreground font-medium'
                )}
              >
                <div className="flex items-center gap-2 text-sm">
                  <FileText className="w-4 h-4 text-rose-600" />
                  PDF
                </div>
                {selectedFormat === 'pdf' && <Check className="w-4 h-4 text-primary" />}
              </button>

              <button
                type="button"
                onClick={() => setSelectedFormat('excel')}
                className={cn(
                  'p-3 rounded-lg border text-left flex items-center justify-between transition-colors relative cursor-pointer',
                  selectedFormat === 'excel'
                    ? 'border-emerald-600 bg-emerald-500/5 text-foreground font-semibold'
                    : 'border-border hover:bg-muted/50 text-muted-foreground font-medium'
                )}
              >
                <div className="flex items-center gap-2 text-sm">
                  <Sheet className="w-4 h-4 text-emerald-600" />
                  Excel (.xlsx)
                </div>
                {selectedFormat === 'excel' && <Check className="w-4 h-4 text-emerald-600" />}
              </button>
            </div>
          </div>

          <div className="p-3 bg-muted/40 rounded-lg border border-border space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Contratos a exportar:</span>
              <span className="font-semibold text-foreground tabular-nums">{filteredCount} registros</span>
            </div>
            <div className="flex items-start justify-between gap-2 pt-1.5 border-t border-border">
              <span className="text-muted-foreground shrink-0">Filtros ativos:</span>
              <span className="font-medium text-foreground text-right">{currentFiltersSummary}</span>
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2.5 pt-3 border-t border-border">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isExporting}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={handleExecuteExport}
            disabled={isExporting || filteredCount === 0}
            className="gap-2"
          >
            {isExporting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {selectedFormat === 'pdf' ? 'Gerando Visualização...' : 'Gerando Planilha...'}
              </>
            ) : (
              <>
                {selectedFormat === 'pdf' ? (
                  <>
                    <Eye className="w-4 h-4 mr-1.5" />
                    Visualizar PDF
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4 mr-1.5" />
                    Baixar Excel (.xlsx)
                  </>
                )}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
