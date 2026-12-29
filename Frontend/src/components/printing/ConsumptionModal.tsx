import { useEffect, useMemo, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Lock } from 'lucide-react';
import {
  PrinterItem,
  PrintingDraftEntry,
  formatReferenceMonth,
  roundCurrency,
} from '@/services/printingService';
import { maskCurrency } from '@/lib/masks';

interface ConsumptionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  printers: PrinterItem[];
  usedPrinterIds: string[];
  lastReadingsByPrinter: Record<string, { reading: number; referenceMonth: string }>;
  pageUnitPrice: number;
  editingEntry: PrintingDraftEntry | null;
  onConfirm: (entry: PrintingDraftEntry) => void;
}

export function ConsumptionModal({
  open,
  onOpenChange,
  printers,
  usedPrinterIds,
  lastReadingsByPrinter,
  pageUnitPrice,
  editingEntry,
  onConfirm,
}: ConsumptionModalProps) {
  const [selectedPrinterId, setSelectedPrinterId] = useState('');
  const [previousReadingInput, setPreviousReadingInput] = useState('');
  const [currentReadingInput, setCurrentReadingInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const availablePrinters = useMemo(() => {
    return printers.filter((p) => {
      if (!p.active) return false;
      if (editingEntry?.printerId === p.id) return true;
      return !usedPrinterIds.includes(p.id);
    });
  }, [printers, usedPrinterIds, editingEntry]);

  const selectedPrinter = useMemo(
    () => printers.find((p) => p.id === selectedPrinterId) || null,
    [printers, selectedPrinterId]
  );

  const lockedReadingInfo = selectedPrinterId
    ? lastReadingsByPrinter[selectedPrinterId] || null
    : null;
  const isPreviousLocked = Boolean(lockedReadingInfo);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingEntry && editingEntry.type === 'CONSUMPTION' && editingEntry.printerId) {
      setSelectedPrinterId(editingEntry.printerId);
      const locked = lastReadingsByPrinter[editingEntry.printerId];
      setPreviousReadingInput(
        locked ? String(locked.reading) : String(editingEntry.previousReading ?? '')
      );
      setCurrentReadingInput(String(editingEntry.currentReading ?? ''));
    } else {
      setSelectedPrinterId('');
      setPreviousReadingInput('');
      setCurrentReadingInput('');
    }
  }, [open, editingEntry, lastReadingsByPrinter]);

  const handleSelectPrinter = (printerId: string) => {
    setSelectedPrinterId(printerId);
    setError(null);
    const locked = lastReadingsByPrinter[printerId];
    if (locked) {
      setPreviousReadingInput(String(locked.reading));
    } else {
      setPreviousReadingInput('');
    }
  };

  const parsedPrev =
    previousReadingInput.trim() === '' ? null : Number(previousReadingInput.trim());
  const parsedCurr =
    currentReadingInput.trim() === '' ? null : Number(currentReadingInput.trim());

  const previewValid =
    parsedPrev !== null &&
    parsedCurr !== null &&
    Number.isInteger(parsedPrev) &&
    Number.isInteger(parsedCurr) &&
    parsedPrev >= 0 &&
    parsedCurr >= parsedPrev;

  const previewConsumption = previewValid ? parsedCurr! - parsedPrev! : null;
  const previewAmount =
    previewConsumption !== null ? roundCurrency(previewConsumption * pageUnitPrice) : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPrinter) {
      setError('Selecione uma impressora.');
      return;
    }
    if (parsedPrev === null || !Number.isInteger(parsedPrev) || parsedPrev < 0) {
      setError('Informe uma leitura anterior válida (inteiro ≥ 0).');
      return;
    }
    if (parsedCurr === null || !Number.isInteger(parsedCurr) || parsedCurr < 0) {
      setError('Informe uma leitura atual válida (inteiro ≥ 0).');
      return;
    }
    if (parsedPrev > parsedCurr) {
      setError('A leitura anterior não pode ser maior que a leitura atual.');
      return;
    }

    const consumption = parsedCurr - parsedPrev;
    const amount = roundCurrency(consumption * pageUnitPrice);

    onConfirm({
      draftId:
        editingEntry?.draftId ||
        `cons-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      type: 'CONSUMPTION',
      printerId: selectedPrinter.id,
      label: selectedPrinter.name,
      sector: selectedPrinter.sector,
      serialNumber: selectedPrinter.serialNumber,
      consumptionType: null,
      previousReading: parsedPrev,
      previousReadingLocked: isPreviousLocked,
      previousReadingMonth: lockedReadingInfo?.referenceMonth || null,
      currentReading: parsedCurr,
      consumption,
      amount,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>
            {editingEntry ? 'Editar Consumo' : 'Adicionar Consumo'}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Formulário de lançamento de consumo por página da impressora
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Impressora</Label>
            <Select value={selectedPrinterId} onValueChange={handleSelectPrinter}>
              <SelectTrigger>
                <SelectValue
                  placeholder={
                    availablePrinters.length === 0
                      ? 'Nenhuma impressora ativa disponível'
                      : 'Selecione a impressora'
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {availablePrinters.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} — {p.serialNumber}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Nº de Série</Label>
              <Input
                value={selectedPrinter?.serialNumber || '—'}
                readOnly
                disabled
                className="font-mono text-xs bg-muted/40"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Setor</Label>
              <Input
                value={selectedPrinter?.sector || '—'}
                readOnly
                disabled
                className="text-xs bg-muted/40"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="cons-prev" className="text-xs font-medium">
                  Leitura Anterior
                </Label>
                {isPreviousLocked && lockedReadingInfo && (
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0 gap-1 font-normal">
                    <Lock className="w-2.5 h-2.5" />
                    Ref. {formatReferenceMonth(lockedReadingInfo.referenceMonth)}
                  </Badge>
                )}
              </div>
              <Input
                id="cons-prev"
                mask="numeric"
                value={previousReadingInput}
                onChange={(e) => setPreviousReadingInput(e.target.value)}
                readOnly={isPreviousLocked}
                disabled={isPreviousLocked || !selectedPrinter}
                placeholder="0"
                className={`tabular-nums text-right ${isPreviousLocked ? 'bg-muted/40' : ''}`}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cons-curr" className="text-xs font-medium">
                Leitura Atual
              </Label>
              <Input
                id="cons-curr"
                mask="numeric"
                value={currentReadingInput}
                onChange={(e) => setCurrentReadingInput(e.target.value)}
                disabled={!selectedPrinter}
                placeholder="0"
                className="tabular-nums text-right"
              />
            </div>
          </div>

          <div className="flex items-center justify-between px-3 py-2.5 rounded-md border border-border bg-muted/30 text-xs">
            <span className="text-muted-foreground">
              Consumo:{' '}
              <strong className="text-foreground tabular-nums">
                {previewConsumption !== null
                  ? `${previewConsumption.toLocaleString('pt-BR')} págs.`
                  : '—'}
              </strong>
            </span>
            <span className="text-muted-foreground">
              Valor:{' '}
              <strong className="text-foreground tabular-nums">
                {previewAmount !== null ? maskCurrency(previewAmount) : '—'}
              </strong>
            </span>
          </div>

          {error && <p className="text-xs text-destructive font-medium">{error}</p>}

          <DialogFooter className="pt-4 border-t mt-2 flex flex-row justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={!selectedPrinter}>
              {editingEntry ? 'Atualizar' : 'Adicionar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
