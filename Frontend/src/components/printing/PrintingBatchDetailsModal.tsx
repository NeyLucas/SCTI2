import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ChevronDown, FileSpreadsheet, FileText, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  PrintingMonthlyBatchDetail,
  formatReferenceMonthLong,
  formatUnitPrice,
} from '@/services/printingService';
import { maskCurrency } from '@/lib/masks';
import { useAsyncAction } from '@/hooks/useAsyncAction';

interface PrintingBatchDetailsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  batch: PrintingMonthlyBatchDetail | null;
  isLoading: boolean;
  onExportPdf: (
    batch: PrintingMonthlyBatchDetail,
    options?: { includeSectorSummary?: boolean }
  ) => Promise<void>;
  onExportExcel: (batch: PrintingMonthlyBatchDetail) => Promise<void>;
}

export function PrintingBatchDetailsModal({
  open,
  onOpenChange,
  batch,
  isLoading,
  onExportPdf,
  onExportExcel,
}: PrintingBatchDetailsModalProps) {
  const pdfAction = useAsyncAction(
    async ({
      batch: target,
      includeSectorSummary,
    }: {
      batch: PrintingMonthlyBatchDetail;
      includeSectorSummary: boolean;
    }) => {
      await onExportPdf(target, { includeSectorSummary });
    }
  );
  const excelAction = useAsyncAction(async (target: PrintingMonthlyBatchDetail) => {
    await onExportExcel(target);
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[1040px] max-h-[90vh] flex flex-col">
        <DialogHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pr-6">
            <div>
              <DialogTitle>
                {batch
                  ? `Lançamento — ${formatReferenceMonthLong(batch.referenceMonth)}`
                  : 'Detalhes do Lançamento'}
              </DialogTitle>
              <DialogDescription className="sr-only">
                Detalhamento completo do lançamento mensal de impressões e comandas
              </DialogDescription>
            </div>
            {batch && (
              <div className="flex items-center gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      size="sm"
                      variant="outline"
                      loading={pdfAction.isLoading}
                      loadingText="Gerando..."
                    >
                      <FileText className="w-3.5 h-3.5 mr-1.5" />
                      PDF
                      <ChevronDown className="w-3.5 h-3.5 ml-1 opacity-60" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={() =>
                        pdfAction.execute({ batch, includeSectorSummary: true })
                      }
                    >
                      Com rateio por setor
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() =>
                        pdfAction.execute({ batch, includeSectorSummary: false })
                      }
                    >
                      Sem rateio por setor
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button
                  size="sm"
                  variant="outline"
                  loading={excelAction.isLoading}
                  loadingText="Gerando..."
                  onClick={() => excelAction.execute(batch)}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 mr-1.5" />
                  Excel
                </Button>
              </div>
            )}
          </div>
        </DialogHeader>

        {isLoading || !batch ? (
          <div className="py-16 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto space-y-5 pr-1">
            {/* Metadados e totais planos */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 border-b border-border pb-4">
              <div>
                <p className="text-[11px] text-muted-foreground">Total de Páginas</p>
                <p className="text-base font-semibold tabular-nums mt-0.5">
                  {batch.totalPages.toLocaleString('pt-BR')}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Impressões</p>
                <p className="text-base font-semibold tabular-nums mt-0.5">
                  {maskCurrency(batch.consumptionTotal)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Comandas</p>
                <p className="text-base font-semibold tabular-nums mt-0.5">
                  {maskCurrency(batch.comandaTotal)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Total do Mês</p>
                <p className="text-base font-bold text-primary tabular-nums mt-0.5">
                  {maskCurrency(batch.grandTotal)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <span className="text-muted-foreground">Valor por página: </span>
                <span className="font-medium tabular-nums">
                  {formatUnitPrice(batch.pageUnitPrice)}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">Lançado por: </span>
                <span className="font-medium">{batch.createdBy?.name || '—'}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Data do registro: </span>
                <span className="font-medium tabular-nums">
                  {format(new Date(batch.createdAt), 'dd/MM/yyyy HH:mm', { locale: ptBR })}
                </span>
              </div>
            </div>

            {batch.notes && (
              <div className="border border-border rounded-md bg-muted/20 px-3 py-2 text-xs">
                <span className="font-semibold text-foreground">Obs. / Nº NF: </span>
                <span className="text-muted-foreground">{batch.notes}</span>
              </div>
            )}

            {/* Tabela detalhada */}
            <div className="border border-border rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-[96px]">Tipo</TableHead>
                      <TableHead>Impressora / Comanda</TableHead>
                      <TableHead>Setor</TableHead>
                      <TableHead>Nº Série</TableHead>
                      <TableHead>Tipo de Consumo</TableHead>
                      <TableHead className="text-right">Leit. Anterior</TableHead>
                      <TableHead className="text-right">Leit. Atual</TableHead>
                      <TableHead className="text-right">Consumo</TableHead>
                      <TableHead className="text-right">Valor</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {batch.entries.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={
                              entry.type === 'CONSUMPTION'
                                ? 'text-primary border-primary/30 bg-primary/5'
                                : 'text-amber-700 dark:text-amber-400 border-amber-500/30 bg-amber-500/5'
                            }
                          >
                            {entry.type === 'CONSUMPTION' ? 'Consumo' : 'Comanda'}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-medium text-foreground">
                          {entry.label}
                        </TableCell>
                        <TableCell>{entry.sector}</TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {entry.type === 'CONSUMPTION' ? entry.serialNumber || '—' : '—'}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {entry.type === 'COMANDA' ? entry.consumptionType || '—' : '—'}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">
                          {entry.type === 'CONSUMPTION' &&
                          entry.previousReading !== null &&
                          entry.previousReading !== undefined
                            ? entry.previousReading.toLocaleString('pt-BR')
                            : '—'}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">
                          {entry.type === 'CONSUMPTION' &&
                          entry.currentReading !== null &&
                          entry.currentReading !== undefined
                            ? entry.currentReading.toLocaleString('pt-BR')
                            : '—'}
                        </TableCell>
                        <TableCell className="text-right tabular-nums font-medium">
                          {entry.type === 'CONSUMPTION' &&
                          entry.consumption !== null &&
                          entry.consumption !== undefined
                            ? entry.consumption.toLocaleString('pt-BR')
                            : '—'}
                        </TableCell>
                        <TableCell className="text-right tabular-nums font-semibold text-foreground">
                          {maskCurrency(entry.amount)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* Rateio por Setor */}
            {batch.sectorSummary && batch.sectorSummary.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Rateio por Setor
                </h3>
                <div className="border border-border rounded-lg overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead>Setor</TableHead>
                        <TableHead className="text-right">Páginas</TableHead>
                        <TableHead className="text-right">Impressões</TableHead>
                        <TableHead className="text-right">Comandas</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                        <TableHead className="text-right">%</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {batch.sectorSummary.map((s) => (
                        <TableRow key={s.sector}>
                          <TableCell className="font-medium">{s.sector}</TableCell>
                          <TableCell className="text-right tabular-nums">
                            {s.pages.toLocaleString('pt-BR')}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {maskCurrency(s.consumptionTotal)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {maskCurrency(s.comandaTotal)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums font-semibold">
                            {maskCurrency(s.total)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-muted-foreground">
                            {s.sharePct.toFixed(1).replace('.', ',')}%
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
          </div>
        )}

        <DialogFooter className="pt-4 border-t mt-2 flex flex-row justify-end gap-3">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
