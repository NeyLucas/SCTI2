import { useEffect, useState } from 'react';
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
import { SectorCombobox } from '@/components/printing/SectorCombobox';
import { PrintingDraftEntry, roundCurrency } from '@/services/printingService';
import { maskCurrency, parseCurrency } from '@/lib/masks';

interface ComandaModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sectors: string[];
  editingEntry: PrintingDraftEntry | null;
  onConfirm: (entry: PrintingDraftEntry) => void;
}

export function ComandaModal({
  open,
  onOpenChange,
  sectors,
  editingEntry,
  onConfirm,
}: ComandaModalProps) {
  const [label, setLabel] = useState('');
  const [consumptionType, setConsumptionType] = useState('');
  const [sector, setSector] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingEntry && editingEntry.type === 'COMANDA') {
      setLabel(editingEntry.label);
      setConsumptionType(editingEntry.consumptionType || '');
      setSector(editingEntry.sector);
      setAmountInput(maskCurrency(editingEntry.amount));
    } else {
      setLabel('');
      setConsumptionType('');
      setSector('');
      setAmountInput('');
    }
  }, [open, editingEntry]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedLabel = label.trim();
    const trimmedType = consumptionType.trim();
    const trimmedSector = sector.trim();
    const amount = roundCurrency(parseCurrency(amountInput));

    if (!trimmedLabel || !trimmedType || !trimmedSector) {
      setError('Preencha nome/comanda, tipo de consumo e setor.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Informe um valor maior que zero.');
      return;
    }

    onConfirm({
      draftId:
        editingEntry?.draftId ||
        `cmd-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      type: 'COMANDA',
      label: trimmedLabel,
      sector: trimmedSector,
      serialNumber: null,
      consumptionType: trimmedType,
      previousReading: null,
      currentReading: null,
      consumption: null,
      amount,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px] overflow-visible">
        <DialogHeader>
          <DialogTitle>{editingEntry ? 'Editar Comanda' : 'Adicionar Comanda'}</DialogTitle>
          <DialogDescription className="sr-only">
            Formulário de lançamento de comanda de impressão ou serviço
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="comanda-label" className="text-xs font-medium">
              Nome / Comanda
            </Label>
            <Input
              id="comanda-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Ex.: Comanda #4021 — Banners"
              maxLength={150}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="comanda-type" className="text-xs font-medium">
              Tipo de Consumo
            </Label>
            <Input
              id="comanda-type"
              value={consumptionType}
              onChange={(e) => setConsumptionType(e.target.value)}
              placeholder="Ex.: Toner, Manutenção, Plotagem..."
              maxLength={100}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SectorCombobox
              id="comanda-sector"
              value={sector}
              onChange={setSector}
              sectors={sectors}
              resetKey={`${open}-${editingEntry?.draftId ?? 'new'}`}
            />

            <div className="space-y-1.5">
              <Label htmlFor="comanda-amount" className="text-xs font-medium">
                Valor
              </Label>
              <Input
                id="comanda-amount"
                mask="currency"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="R$ 0,00"
                className="tabular-nums text-right"
              />
            </div>
          </div>

          {error && <p className="text-xs text-destructive font-medium">{error}</p>}

          <DialogFooter className="pt-4 border-t mt-2 flex flex-row justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit">{editingEntry ? 'Atualizar' : 'Adicionar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
