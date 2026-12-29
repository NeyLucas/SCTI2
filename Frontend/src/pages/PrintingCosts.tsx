import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';
import {
  AlertCircle,
  Check,
  ChevronDown,
  Edit,
  Eye,
  FileSpreadsheet,
  FileText,
  History,
  Loader2,
  MoreVertical,
  Plus,
  Power,
  Printer,
  ReceiptText,
  Search,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { AnimatedTabs } from '@/components/ui/animated-tabs';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DataTablePagination, usePagination } from '@/components/common/DataTablePagination';
import { FilePreviewModal } from '@/components/common/FilePreviewModal';
import { PrinterModal } from '@/components/printing/PrinterModal';
import { ConsumptionModal } from '@/components/printing/ConsumptionModal';
import { ComandaModal } from '@/components/printing/ComandaModal';
import { PrintingBatchDetailsModal } from '@/components/printing/PrintingBatchDetailsModal';
import { MonthYearPicker } from '@/components/printing/MonthYearPicker';
import { useAllPermissions } from '@/hooks/usePermissions';
import { useAsyncAction, useKeyedAsyncAction } from '@/hooks/useAsyncAction';
import { useUnsavedChanges } from '@/contexts/UnsavedChangesContext';
import { useAuth } from '@/store/useAuth';
import { maskCurrency } from '@/lib/masks';
import {
  PrinterItem,
  PrintingDraftEntry,
  PrintingMonthlyBatchDetail,
  PrintingMonthlyBatchSummary,
  formatReferenceMonth,
  formatReferenceMonthLong,
  formatUnitPrice,
  printingService,
  roundCurrency,
} from '@/services/printingService';

export function PrintingCosts() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { checkPermission } = useAllPermissions();
  const { setDirty } = useUnsavedChanges();

  const canCreate = checkPermission('printing', 'create');
  const canEdit = checkPermission('printing', 'edit');
  const canDelete = checkPermission('printing', 'delete');

  const tabs = useMemo(() => {
    const list = [];
    if (canCreate) {
      list.push({ id: 'launch', label: 'Lançamento', icon: <Plus className="w-3.5 h-3.5" /> });
    }
    list.push({ id: 'history', label: 'Histórico', icon: <History className="w-3.5 h-3.5" /> });
    list.push({ id: 'printers', label: 'Impressoras', icon: <Printer className="w-3.5 h-3.5" /> });
    return list;
  }, [canCreate]);

  const [activeTab, setActiveTab] = useState<string>(canCreate ? 'launch' : 'history');

  useEffect(() => {
    if (!tabs.some((t) => t.id === activeTab)) {
      setActiveTab(tabs[0]?.id || 'history');
    }
  }, [tabs, activeTab]);

  // Estado do lançamento mensal (rascunho não salvo)
  const [selectedMonth, setSelectedMonth] = useState('');
  const [pendingMonth, setPendingMonth] = useState<string | null>(null);
  const [monthChangeConfirmOpen, setMonthChangeConfirmOpen] = useState(false);
  const [batchNotes, setBatchNotes] = useState('');
  const [draftEntries, setDraftEntries] = useState<PrintingDraftEntry[]>([]);

  // Modais de lançamento
  const [consumptionModalOpen, setConsumptionModalOpen] = useState(false);
  const [comandaModalOpen, setComandaModalOpen] = useState(false);
  const [editingDraft, setEditingDraft] = useState<PrintingDraftEntry | null>(null);
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);

  // Modal de preço por página
  const [priceModalOpen, setPriceModalOpen] = useState(false);
  const [priceInput, setPriceInput] = useState('');
  const priceAction = useAsyncAction(async (numeric: number) => {
    try {
      const updated = await printingService.updateConfig(numeric);
      queryClient.setQueryData(['printing-config'], updated);
      queryClient.invalidateQueries({ queryKey: ['printing-month-status'] });
      // Recalcula valores de consumo do rascunho em aberto com o novo preço
      setDraftEntries((prev) =>
        prev.map((entry) =>
          entry.type === 'CONSUMPTION'
            ? {
                ...entry,
                amount: roundCurrency((entry.consumption || 0) * updated.pageUnitPrice),
              }
            : entry
        )
      );
      toast.success(`Valor por página atualizado para ${formatUnitPrice(updated.pageUnitPrice)}.`);
      setPriceModalOpen(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Erro ao atualizar valor por página.');
    }
  });

  // Impressoras
  const [printerSearch, setPrinterSearch] = useState('');
  const [printerStatusFilter, setPrinterStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [printerModalOpen, setPrinterModalOpen] = useState(false);
  const [editingPrinter, setEditingPrinter] = useState<PrinterItem | null>(null);
  const [printerToDelete, setPrinterToDelete] = useState<PrinterItem | null>(null);
  const togglePrinterAction = useKeyedAsyncAction<string>();

  // Histórico e visualização
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedBatchDetail, setSelectedBatchDetail] = useState<PrintingMonthlyBatchDetail | null>(null);
  const [loadingBatchDetail, setLoadingBatchDetail] = useState(false);
  const [batchToDelete, setBatchToDelete] = useState<PrintingMonthlyBatchSummary | null>(null);
  const exportAction = useKeyedAsyncAction<string>();

  // Preview de PDF
  const [previewPdf, setPreviewPdf] = useState<{ url: string; fileName: string; title: string } | null>(null);

  // Proteção de alterações não salvas (fechar aba / F5 / navegação interna)
  const hasUnsavedDraft = canCreate && draftEntries.length > 0;
  useEffect(() => {
    setDirty(
      hasUnsavedDraft,
      'Existem registros ainda não salvos neste lançamento mensal. Se sair agora, todas as alterações serão perdidas.'
    );
    return () => setDirty(false);
  }, [hasUnsavedDraft, setDirty]);

  // Queries
  const { data: configData } = useQuery({
    queryKey: ['printing-config'],
    queryFn: printingService.getConfig,
  });
  const pageUnitPrice = configData?.pageUnitPrice ?? 0.03;

  const { data: sectors = [] } = useQuery({
    queryKey: ['printing-sectors'],
    queryFn: printingService.getSectors,
  });

  const { data: printers = [], isLoading: isLoadingPrinters } = useQuery({
    queryKey: ['printing-printers'],
    queryFn: () => printingService.getPrinters(),
  });

  const { data: batches = [], isLoading: isLoadingBatches } = useQuery({
    queryKey: ['printing-batches'],
    queryFn: printingService.getBatches,
  });

  const isValidMonthFormat = /^\d{4}-(0[1-9]|1[0-2])$/.test(selectedMonth);

  const { data: monthStatus, isFetching: isCheckingMonth } = useQuery({
    queryKey: ['printing-month-status', selectedMonth],
    queryFn: () => printingService.getMonthStatus(selectedMonth),
    enabled: isValidMonthFormat,
  });

  const savedMonths = useMemo(
    () => batches.map((b) => b.referenceMonth),
    [batches]
  );

  const monthAlreadyExists = Boolean(isValidMonthFormat && monthStatus?.exists);
  const lastReadingsByPrinter = monthStatus?.lastReadingsByPrinter || {};

  // Totais do rascunho
  const draftTotals = useMemo(() => {
    let totalPages = 0;
    let consumptionTotal = 0;
    let comandaTotal = 0;
    for (const entry of draftEntries) {
      if (entry.type === 'CONSUMPTION') {
        totalPages += entry.consumption || 0;
        consumptionTotal = roundCurrency(consumptionTotal + entry.amount);
      } else {
        comandaTotal = roundCurrency(comandaTotal + entry.amount);
      }
    }
    return {
      totalPages,
      consumptionTotal,
      comandaTotal,
      grandTotal: roundCurrency(consumptionTotal + comandaTotal),
    };
  }, [draftEntries]);

  const usedPrinterIds = useMemo(
    () =>
      draftEntries
        .filter((e) => e.type === 'CONSUMPTION' && e.printerId)
        .map((e) => e.printerId as string),
    [draftEntries]
  );

  // Filtro de impressoras
  const filteredPrinters = useMemo(() => {
    const q = printerSearch.trim().toLowerCase();
    return printers.filter((p) => {
      if (printerStatusFilter === 'ACTIVE' && !p.active) return false;
      if (printerStatusFilter === 'INACTIVE' && p.active) return false;
      if (q) {
        return (
          p.name.toLowerCase().includes(q) ||
          p.serialNumber.toLowerCase().includes(q) ||
          p.sector.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [printers, printerSearch, printerStatusFilter]);

  const historyPagination = usePagination(batches, 12);
  const printersPagination = usePagination(filteredPrinters, 12);

  // Mutations
  const createPrinterMutation = useMutation({
    mutationFn: printingService.createPrinter,
    onSuccess: () => {
      toast.success('Impressora cadastrada.');
      queryClient.invalidateQueries({ queryKey: ['printing-printers'] });
      queryClient.invalidateQueries({ queryKey: ['printing-sectors'] });
    },
  });

  const updatePrinterMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: { name: string; serialNumber: string; sector: string } }) =>
      printingService.updatePrinter(id, data),
    onSuccess: () => {
      toast.success('Impressora atualizada.');
      queryClient.invalidateQueries({ queryKey: ['printing-printers'] });
      queryClient.invalidateQueries({ queryKey: ['printing-sectors'] });
    },
  });

  const deletePrinterMutation = useMutation({
    mutationFn: printingService.deletePrinter,
    onSuccess: () => {
      toast.success('Impressora excluída.');
      queryClient.invalidateQueries({ queryKey: ['printing-printers'] });
      queryClient.invalidateQueries({ queryKey: ['printing-sectors'] });
      setPrinterToDelete(null);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.error || 'Erro ao excluir impressora.');
    },
  });

  const saveBatchMutation = useMutation({
    mutationFn: printingService.createBatch,
    onSuccess: (created) => {
      toast.success(`Lançamento de ${formatReferenceMonth(created.referenceMonth)} salvo.`);
      setDraftEntries([]);
      setBatchNotes('');
      setConfirmSaveOpen(false);
      queryClient.invalidateQueries({ queryKey: ['printing-batches'] });
      queryClient.invalidateQueries({ queryKey: ['printing-month-status'] });
      queryClient.invalidateQueries({ queryKey: ['printing-printers'] });
      queryClient.invalidateQueries({ queryKey: ['printing-sectors'] });
      setSelectedBatchDetail(created);
      setDetailsModalOpen(true);
      setActiveTab('history');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.error || 'Erro ao salvar lançamento.');
    },
  });

  const deleteBatchMutation = useMutation({
    mutationFn: printingService.deleteBatch,
    onSuccess: () => {
      toast.success('Lançamento mensal excluído.');
      setBatchToDelete(null);
      queryClient.invalidateQueries({ queryKey: ['printing-batches'] });
      queryClient.invalidateQueries({ queryKey: ['printing-month-status'] });
      queryClient.invalidateQueries({ queryKey: ['printing-printers'] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.error || 'Erro ao excluir lançamento.');
    },
  });

  // Handlers
  const handleMonthInputChange = (nextMonth: string) => {
    if (nextMonth === selectedMonth) return;
    if (draftEntries.length > 0) {
      setPendingMonth(nextMonth);
      setMonthChangeConfirmOpen(true);
      return;
    }
    setSelectedMonth(nextMonth);
  };

  const confirmMonthChange = () => {
    if (pendingMonth !== null) {
      setSelectedMonth(pendingMonth);
      setDraftEntries([]);
      setBatchNotes('');
      setPendingMonth(null);
    }
    setMonthChangeConfirmOpen(false);
  };

  const handleSaveDraftEntry = (entry: PrintingDraftEntry) => {
    setDraftEntries((prev) => {
      const idx = prev.findIndex((item) => item.draftId === entry.draftId);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = entry;
        return next;
      }
      return [...prev, entry];
    });
  };

  const handleEditDraft = (entry: PrintingDraftEntry) => {
    setEditingDraft(entry);
    if (entry.type === 'CONSUMPTION') {
      setConsumptionModalOpen(true);
    } else {
      setComandaModalOpen(true);
    }
  };

  const handleDeleteDraft = (draftId: string) => {
    setDraftEntries((prev) => prev.filter((item) => item.draftId !== draftId));
  };

  const handleConfirmSaveBatch = async () => {
    if (!selectedMonth || monthAlreadyExists || draftEntries.length === 0) return;
    await saveBatchMutation.mutateAsync({
      referenceMonth: selectedMonth,
      notes: batchNotes.trim() || undefined,
      entries: draftEntries.map((e) =>
        e.type === 'CONSUMPTION'
          ? {
              type: 'CONSUMPTION' as const,
              printerId: e.printerId!,
              previousReading: e.previousReading ?? 0,
              currentReading: e.currentReading ?? 0,
            }
          : {
              type: 'COMANDA' as const,
              label: e.label,
              consumptionType: e.consumptionType || '',
              sector: e.sector,
              amount: e.amount,
            }
      ),
    });
  };

  const handleOpenPriceModal = () => {
    setPriceInput(String(pageUnitPrice).replace('.', ','));
    setPriceModalOpen(true);
  };

  const handleSavePagePrice = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(priceInput.trim().replace(',', '.'));
    if (!Number.isFinite(numeric) || numeric <= 0) {
      toast.error('Informe um valor por página válido (maior que zero).');
      return;
    }

    await priceAction.execute(numeric);
  };

  const handleTogglePrinter = (printer: PrinterItem) => {
    return togglePrinterAction.run(printer.id, async () => {
      try {
        const updated = await printingService.togglePrinter(printer.id);
        toast.success(
          updated.active ? 'Impressora ativada.' : 'Impressora desativada.'
        );
        queryClient.invalidateQueries({ queryKey: ['printing-printers'] });
      } catch (err: any) {
        toast.error(err?.response?.data?.error || 'Erro ao alterar status.');
      }
    });
  };

  const openBatchDetails = async (batchId: string) => {
    setDetailsModalOpen(true);
    setLoadingBatchDetail(true);
    setSelectedBatchDetail(null);
    try {
      const detail = await printingService.getBatchById(batchId);
      setSelectedBatchDetail(detail);
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Erro ao carregar lançamento.');
      setDetailsModalOpen(false);
    } finally {
      setLoadingBatchDetail(false);
    }
  };

  const runBatchExport = async (
    batch: PrintingMonthlyBatchDetail,
    formatType: 'pdf' | 'excel',
    options?: { includeSectorSummary?: boolean }
  ) => {
    const { exportPrintingBatchReport } = await import('@/services/reportService');
    const result = await exportPrintingBatchReport({
      batch,
      currentUser: user ? { name: user.name, email: user.email } : null,
      format: formatType,
      preview: formatType === 'pdf',
      includeSectorSummary: options?.includeSectorSummary ?? true,
    });

    if (formatType === 'pdf' && result) {
      setPreviewPdf({
        url: result.blobUrl,
        fileName: result.filename,
        title: `Custos de Impressão — ${formatReferenceMonthLong(batch.referenceMonth)}`,
      });
    }
  };

  const handleExportFromRow = (
    batchId: string,
    formatType: 'pdf' | 'excel',
    options?: { includeSectorSummary?: boolean }
  ) => {
    return exportAction.run(`${batchId}-${formatType}`, async () => {
      try {
        const detail = await printingService.getBatchById(batchId);
        await runBatchExport(detail, formatType, options);
      } catch (err: any) {
        toast.error(err?.response?.data?.error || 'Erro ao gerar relatório.');
      }
    });
  };

  const canAddRows = canCreate && Boolean(selectedMonth) && !monthAlreadyExists && !isCheckingMonth;

  return (
    <div className="space-y-5 max-w-[1440px] mx-auto pb-8">
      {/* Cabeçalho enxuto no padrão SCTI */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Impressões</h1>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-md border border-border bg-card text-xs">
            <span className="text-muted-foreground">Página:</span>
            <strong className="text-foreground tabular-nums">
              {formatUnitPrice(pageUnitPrice)}
            </strong>
            {canEdit && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs text-primary"
                onClick={handleOpenPriceModal}
              >
                Alterar
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Navegação por abas */}
      <AnimatedTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={setActiveTab}
        variant="underline"
        layoutId="printing-tabs"
      />

      {/* ABA: LANÇAMENTO */}
      {activeTab === 'launch' && canCreate && (
        <div className="space-y-4">
          {/* Barra superior de controle */}
          <div className="bg-card border border-border rounded-lg p-3 flex flex-col lg:flex-row lg:items-end gap-3">
            <div className="flex flex-col sm:flex-row sm:items-end gap-2.5 shrink-0">
              <div className="space-y-1 w-full sm:w-[210px]">
                <Label htmlFor="launch-month" className="text-xs text-muted-foreground">
                  Mês de lançamento
                </Label>
                <MonthYearPicker
                  id="launch-month"
                  value={selectedMonth}
                  onChange={handleMonthInputChange}
                  savedMonths={savedMonths}
                />
              </div>

              <div className="space-y-1">
                <span className="block text-xs font-medium text-muted-foreground">
                  Adicionar registro
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-9 px-3"
                    disabled={!canAddRows}
                    onClick={() => {
                      setEditingDraft(null);
                      setConsumptionModalOpen(true);
                    }}
                  >
                    <Printer className="w-3.5 h-3.5 mr-1.5" />
                    Consumo
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-9 px-3"
                    disabled={!canAddRows}
                    onClick={() => {
                      setEditingDraft(null);
                      setComandaModalOpen(true);
                    }}
                  >
                    <ReceiptText className="w-3.5 h-3.5 mr-1.5" />
                    Comanda
                  </Button>
                </div>
              </div>
            </div>

            <div className="hidden lg:block h-9 w-px bg-border shrink-0" aria-hidden="true" />

            <div className="space-y-1 flex-1 min-w-[220px]">
              <Label htmlFor="launch-notes" className="text-xs text-muted-foreground">
                Observação / Nº NF (opcional)
              </Label>
              <Input
                id="launch-notes"
                value={batchNotes}
                onChange={(e) => setBatchNotes(e.target.value)}
                placeholder="Ex.: NF 12450 — Fechamento mensal"
                maxLength={500}
                disabled={!selectedMonth || monthAlreadyExists}
                className="h-9 text-xs"
              />
            </div>
          </div>

          {/* Aviso de mês já lançado */}
          {monthAlreadyExists && monthStatus?.batchId && (
            <div className="border border-amber-500/30 bg-amber-500/5 rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm text-amber-800 dark:text-amber-300">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  Já existe lançamento salvo para{' '}
                  <strong>{formatReferenceMonthLong(selectedMonth)}</strong>. Meses salvos não podem ser modificados.
                </span>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => openBatchDetails(monthStatus.batchId!)}
              >
                <Eye className="w-3.5 h-3.5 mr-1.5" />
                Ver lançamento
              </Button>
            </div>
          )}

          {/* Tabela principal de lançamento */}
          <div className="bg-card border border-border rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-[100px]">Tipo</TableHead>
                    <TableHead>Impressora / Comanda</TableHead>
                    <TableHead>Setor</TableHead>
                    <TableHead>Nº Série</TableHead>
                    <TableHead>Tipo de Consumo</TableHead>
                    <TableHead className="text-right">Leit. Anterior</TableHead>
                    <TableHead className="text-right">Leit. Atual</TableHead>
                    <TableHead className="text-right">Consumo</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                    <TableHead className="text-right w-[90px]">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!selectedMonth ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell
                        colSpan={10}
                        className="h-32 text-center text-sm text-muted-foreground"
                      >
                        Selecione o mês de lançamento para começar.
                      </TableCell>
                    </TableRow>
                  ) : monthAlreadyExists ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell
                        colSpan={10}
                        className="h-28 text-center text-sm text-muted-foreground"
                      >
                        Escolha outro mês ou consulte o registro existente no Histórico.
                      </TableCell>
                    </TableRow>
                  ) : draftEntries.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell
                        colSpan={10}
                        className="h-32 text-center text-sm text-muted-foreground"
                      >
                        Nenhum registro adicionado para {formatReferenceMonthLong(selectedMonth)}.
                      </TableCell>
                    </TableRow>
                  ) : (
                    draftEntries.map((entry) => (
                      <TableRow key={entry.draftId}>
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
                          {entry.type === 'CONSUMPTION' && entry.previousReading !== null && entry.previousReading !== undefined
                            ? entry.previousReading.toLocaleString('pt-BR')
                            : '—'}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">
                          {entry.type === 'CONSUMPTION' && entry.currentReading !== null && entry.currentReading !== undefined
                            ? entry.currentReading.toLocaleString('pt-BR')
                            : '—'}
                        </TableCell>
                        <TableCell className="text-right tabular-nums font-medium">
                          {entry.type === 'CONSUMPTION' && entry.consumption !== null && entry.consumption !== undefined
                            ? entry.consumption.toLocaleString('pt-BR')
                            : '—'}
                        </TableCell>
                        <TableCell className="text-right tabular-nums font-semibold text-foreground">
                          {maskCurrency(entry.amount)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              title="Editar"
                              onClick={() => handleEditDraft(entry)}
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-muted-foreground hover:text-destructive"
                              title="Excluir"
                              onClick={() => handleDeleteDraft(entry.draftId)}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>

          {/* Rodapé de totalização do mês + confirmação */}
          <div className="bg-card border border-border rounded-lg px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-8">
              <div>
                <p className="text-[11px] text-muted-foreground">Total Páginas</p>
                <p className="text-sm font-semibold tabular-nums">
                  {draftTotals.totalPages.toLocaleString('pt-BR')}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Impressões</p>
                <p className="text-sm font-semibold tabular-nums">
                  {maskCurrency(draftTotals.consumptionTotal)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Comandas</p>
                <p className="text-sm font-semibold tabular-nums">
                  {maskCurrency(draftTotals.comandaTotal)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Total do Mês</p>
                <p className="text-lg font-bold text-primary tabular-nums leading-tight">
                  {maskCurrency(draftTotals.grandTotal)}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                disabled={!canAddRows || draftEntries.length === 0 || saveBatchMutation.isPending}
                onClick={() => setConfirmSaveOpen(true)}
              >
                <Check className="w-4 h-4 mr-1.5" />
                Confirmar Lançamento
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ABA: HISTÓRICO */}
      {activeTab === 'history' && (
        <div className="space-y-4">
          <div className="bg-card border border-border rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Mês</TableHead>
                    <TableHead className="text-right">Registros</TableHead>
                    <TableHead className="text-right">Páginas</TableHead>
                    <TableHead className="text-right">Impressões</TableHead>
                    <TableHead className="text-right">Comandas</TableHead>
                    <TableHead className="text-right">Total do Mês</TableHead>
                    <TableHead>Salvo em</TableHead>
                    <TableHead className="text-right w-[135px]">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoadingBatches ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={8} className="h-28 text-center text-sm text-muted-foreground">
                        Carregando histórico...
                      </TableCell>
                    </TableRow>
                  ) : batches.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={8} className="h-32 text-center text-sm text-muted-foreground">
                        Nenhum lançamento mensal salvo.
                      </TableCell>
                    </TableRow>
                  ) : (
                    historyPagination.paginatedItems.map((batch) => (
                      <TableRow
                        key={batch.id}
                        className="cursor-pointer"
                        onClick={(e) => {
                          const target = e.target as HTMLElement;
                          if (target.closest('button, a, input, [role="menuitem"], .no-row-click')) return;
                          openBatchDetails(batch.id);
                        }}
                      >
                        <TableCell>
                          <div className="font-semibold text-foreground">
                            {formatReferenceMonthLong(batch.referenceMonth)}
                          </div>
                          {batch.notes && (
                            <div className="text-xs text-muted-foreground truncate max-w-[240px]">
                              {batch.notes}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">
                          {batch.totalEntries}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {batch.totalPages.toLocaleString('pt-BR')}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">
                          {maskCurrency(batch.consumptionTotal)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">
                          {maskCurrency(batch.comandaTotal)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums font-semibold text-foreground">
                          {maskCurrency(batch.grandTotal)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground tabular-nums">
                          {format(new Date(batch.createdAt), 'dd/MM/yyyy', { locale: ptBR })}
                        </TableCell>
                        <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex items-center justify-end gap-1">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="h-7 px-2 text-xs gap-1"
                                  disabled={exportAction.isLoading(`${batch.id}-pdf`)}
                                  title="Exportar PDF"
                                >
                                  {exportAction.isLoading(`${batch.id}-pdf`) ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <FileText className="w-3.5 h-3.5" />
                                  )}
                                  PDF
                                  <ChevronDown className="w-3 h-3 opacity-60" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onClick={() =>
                                    handleExportFromRow(batch.id, 'pdf', {
                                      includeSectorSummary: true,
                                    })
                                  }
                                >
                                  Com rateio por setor
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() =>
                                    handleExportFromRow(batch.id, 'pdf', {
                                      includeSectorSummary: false,
                                    })
                                  }
                                >
                                  Sem rateio por setor
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>

                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                  <MoreVertical className="w-4 h-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => openBatchDetails(batch.id)}>
                                  <Eye className="w-4 h-4 mr-2" />
                                  Visualizar
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  disabled={exportAction.isLoading(`${batch.id}-excel`)}
                                  onClick={() => handleExportFromRow(batch.id, 'excel')}
                                >
                                  <FileSpreadsheet className="w-4 h-4 mr-2" />
                                  Exportar Excel
                                </DropdownMenuItem>
                                {canDelete && (
                                  <DropdownMenuItem
                                    className="text-destructive focus:text-destructive"
                                    onClick={() => setBatchToDelete(batch)}
                                  >
                                    <Trash2 className="w-4 h-4 mr-2" />
                                    Excluir mês
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
            {batches.length > 0 && (
              <DataTablePagination
                currentPage={historyPagination.currentPage}
                totalPages={historyPagination.totalPages}
                pageSize={historyPagination.pageSize}
                totalItems={historyPagination.totalItems}
                onPageChange={historyPagination.setCurrentPage}
                onPageSizeChange={historyPagination.setPageSize}
              />
            )}
          </div>
        </div>
      )}

      {/* ABA: IMPRESSORAS */}
      {activeTab === 'printers' && (
        <div className="space-y-4">
          <div className="bg-card border border-border rounded-lg p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
              <Input
                value={printerSearch}
                onChange={(e) => setPrinterSearch(e.target.value)}
                placeholder="Buscar por nome, série ou setor..."
                className="pl-9 h-9 text-xs"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Select
                value={printerStatusFilter}
                onValueChange={(v) => setPrinterStatusFilter(v as 'ALL' | 'ACTIVE' | 'INACTIVE')}
              >
                <SelectTrigger className="w-full sm:w-[150px] h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todas</SelectItem>
                  <SelectItem value="ACTIVE">Ativas</SelectItem>
                  <SelectItem value="INACTIVE">Inativas</SelectItem>
                </SelectContent>
              </Select>

              {canEdit && (
                <Button
                  type="button"
                  size="sm"
                  className="h-9 px-3 shrink-0"
                  onClick={() => {
                    setEditingPrinter(null);
                    setPrinterModalOpen(true);
                  }}
                >
                  <Plus className="w-3.5 h-3.5 mr-1.5" />
                  Nova Impressora
                </Button>
              )}
            </div>
          </div>

          <div className="bg-card border border-border rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Nome</TableHead>
                    <TableHead>Nº de Série</TableHead>
                    <TableHead>Setor</TableHead>
                    <TableHead>Status</TableHead>
                    {canEdit && <TableHead className="text-right w-[100px]">Ações</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoadingPrinters ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell
                        colSpan={canEdit ? 5 : 4}
                        className="h-28 text-center text-sm text-muted-foreground"
                      >
                        Carregando impressoras...
                      </TableCell>
                    </TableRow>
                  ) : filteredPrinters.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell
                        colSpan={canEdit ? 5 : 4}
                        className="h-32 text-center text-sm text-muted-foreground"
                      >
                        Nenhuma impressora encontrada.
                      </TableCell>
                    </TableRow>
                  ) : (
                    printersPagination.paginatedItems.map((printer) => (
                      <TableRow key={printer.id}>
                        <TableCell className="font-medium text-foreground">
                          {printer.name}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {printer.serialNumber}
                        </TableCell>
                        <TableCell>{printer.sector}</TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={
                              printer.active
                                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                                : 'bg-muted text-muted-foreground border-border'
                            }
                          >
                            {printer.active ? 'Ativa' : 'Inativa'}
                          </Badge>
                        </TableCell>
                        {canEdit && (
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                  <MoreVertical className="w-4 h-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onClick={() => {
                                    setEditingPrinter(printer);
                                    setPrinterModalOpen(true);
                                  }}
                                >
                                  <Edit className="w-4 h-4 mr-2" />
                                  Editar
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  disabled={togglePrinterAction.isLoading(printer.id)}
                                  onClick={() => handleTogglePrinter(printer)}
                                >
                                  <Power className="w-4 h-4 mr-2" />
                                  {printer.active ? 'Desativar' : 'Ativar'}
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  className="text-destructive focus:text-destructive"
                                  onClick={() => setPrinterToDelete(printer)}
                                >
                                  <Trash2 className="w-4 h-4 mr-2" />
                                  Excluir
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        )}
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
            {filteredPrinters.length > 0 && (
              <DataTablePagination
                currentPage={printersPagination.currentPage}
                totalPages={printersPagination.totalPages}
                pageSize={printersPagination.pageSize}
                totalItems={printersPagination.totalItems}
                onPageChange={printersPagination.setCurrentPage}
                onPageSizeChange={printersPagination.setPageSize}
              />
            )}
          </div>
        </div>
      )}

      {/* Modal: Impressora */}
      <PrinterModal
        open={printerModalOpen}
        onOpenChange={setPrinterModalOpen}
        printer={editingPrinter}
        sectors={sectors}
        onSave={async (data) => {
          if (editingPrinter) {
            await updatePrinterMutation.mutateAsync({ id: editingPrinter.id, data });
          } else {
            await createPrinterMutation.mutateAsync(data);
          }
        }}
      />

      {/* Modal: Consumo */}
      <ConsumptionModal
        open={consumptionModalOpen}
        onOpenChange={setConsumptionModalOpen}
        printers={printers}
        usedPrinterIds={usedPrinterIds}
        lastReadingsByPrinter={lastReadingsByPrinter}
        pageUnitPrice={pageUnitPrice}
        editingEntry={editingDraft?.type === 'CONSUMPTION' ? editingDraft : null}
        onConfirm={handleSaveDraftEntry}
      />

      {/* Modal: Comanda */}
      <ComandaModal
        open={comandaModalOpen}
        onOpenChange={setComandaModalOpen}
        sectors={sectors}
        editingEntry={editingDraft?.type === 'COMANDA' ? editingDraft : null}
        onConfirm={handleSaveDraftEntry}
      />

      {/* Modal: Valor por página */}
      <Dialog
        open={priceModalOpen}
        onOpenChange={(next) => !priceAction.isLoading && setPriceModalOpen(next)}
      >
        <DialogContent className="sm:max-w-[360px]">
          <DialogHeader>
            <DialogTitle>Valor por Página</DialogTitle>
            <DialogDescription className="sr-only">
              Alterar o valor cobrado por página impressa
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSavePagePrice} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="page-unit-price" className="text-xs font-medium">
                Custo em R$ (ex.: 0,03)
              </Label>
              <Input
                id="page-unit-price"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                placeholder="0,03"
                className="tabular-nums text-right"
                disabled={priceAction.isLoading}
              />
            </div>
            <DialogFooter className="pt-4 border-t mt-2 flex flex-row justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPriceModalOpen(false)}
                disabled={priceAction.isLoading}
              >
                Cancelar
              </Button>
              <Button type="submit" loading={priceAction.isLoading} loadingText="Salvando...">
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal: Detalhes do histórico */}
      <PrintingBatchDetailsModal
        open={detailsModalOpen}
        onOpenChange={setDetailsModalOpen}
        batch={selectedBatchDetail}
        isLoading={loadingBatchDetail}
        onExportPdf={(batch, options) => runBatchExport(batch, 'pdf', options)}
        onExportExcel={(batch) => runBatchExport(batch, 'excel')}
      />

      {/* Preview PDF */}
      <FilePreviewModal
        isOpen={Boolean(previewPdf)}
        onClose={() => {
          if (previewPdf?.url) URL.revokeObjectURL(previewPdf.url);
          setPreviewPdf(null);
        }}
        url={previewPdf?.url || null}
        fileName={previewPdf?.fileName || 'relatorio.pdf'}
        title={previewPdf?.title || 'Relatório de Impressões'}
        fileType="pdf"
      />

      {/* Confirmar fechamento do mês */}
      <ConfirmDialog
        open={confirmSaveOpen}
        onOpenChange={setConfirmSaveOpen}
        title="Confirmar lançamento mensal"
        description={`Deseja salvar ${draftEntries.length} ${draftEntries.length === 1 ? 'registro' : 'registros'} em ${formatReferenceMonthLong(selectedMonth)} (total ${maskCurrency(draftTotals.grandTotal)})? Após salvo, o mês não poderá ser editado.`}
        confirmText="Salvar lançamento"
        loadingText="Salvando..."
        variant="default"
        onConfirm={handleConfirmSaveBatch}
      />

      {/* Confirmar troca de mês com rascunho */}
      <ConfirmDialog
        open={monthChangeConfirmOpen}
        onOpenChange={(open) => {
          setMonthChangeConfirmOpen(open);
          if (!open) setPendingMonth(null);
        }}
        title="Descartar rascunho?"
        description="Trocar o mês vai descartar os registros ainda não salvos na tabela."
        confirmText="Trocar mês"
        cancelText="Continuar no mês atual"
        variant="destructive"
        onConfirm={confirmMonthChange}
      />

      {/* Confirmar exclusão de mês do histórico */}
      <ConfirmDialog
        open={Boolean(batchToDelete)}
        onOpenChange={(open) => !open && setBatchToDelete(null)}
        title="Excluir lançamento mensal"
        description={
          batchToDelete
            ? `Excluir permanentemente todo o lançamento de ${formatReferenceMonthLong(batchToDelete.referenceMonth)} (${maskCurrency(batchToDelete.grandTotal)})?`
            : ''
        }
        confirmText="Excluir"
        loadingText="Excluindo..."
        variant="destructive"
        onConfirm={async () => {
          if (!batchToDelete) return;
          await deleteBatchMutation.mutateAsync(batchToDelete.id);
        }}
      />

      {/* Confirmar exclusão de impressora */}
      <ConfirmDialog
        open={Boolean(printerToDelete)}
        onOpenChange={(open) => !open && setPrinterToDelete(null)}
        title="Excluir impressora"
        description={
          printerToDelete
            ? `Deseja excluir a impressora "${printerToDelete.name}" (${printerToDelete.serialNumber})?`
            : ''
        }
        confirmText="Excluir"
        loadingText="Excluindo..."
        variant="destructive"
        onConfirm={async () => {
          if (!printerToDelete) return;
          await deletePrinterMutation.mutateAsync(printerToDelete.id);
        }}
      />
    </div>
  );
}
