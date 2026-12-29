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
import { PrinterItem } from '@/services/printingService';
import { useAsyncAction } from '@/hooks/useAsyncAction';

interface PrinterModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  printer: PrinterItem | null;
  sectors: string[];
  onSave: (data: { name: string; serialNumber: string; sector: string }) => Promise<void>;
}

export function PrinterModal({
  open,
  onOpenChange,
  printer,
  sectors,
  onSave,
}: PrinterModalProps) {
  const [name, setName] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [sector, setSector] = useState('');
  const [error, setError] = useState<string | null>(null);
  const saveAction = useAsyncAction(
    async (payload: { name: string; serialNumber: string; sector: string }) => {
      try {
        await onSave(payload);
        onOpenChange(false);
      } catch (err: any) {
        setError(err?.response?.data?.error || 'Erro ao salvar impressora.');
      }
    }
  );

  useEffect(() => {
    if (!open) return;
    setName(printer?.name || '');
    setSerialNumber(printer?.serialNumber || '');
    setSector(printer?.sector || '');
    setError(null);
  }, [open, printer]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedSerial = serialNumber.trim();
    const trimmedSector = sector.trim();

    if (!trimmedName || !trimmedSerial || !trimmedSector) {
      setError('Preencha nome, nº de série e setor.');
      return;
    }

    setError(null);
    await saveAction.execute({
      name: trimmedName,
      serialNumber: trimmedSerial,
      sector: trimmedSector,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !saveAction.isLoading && onOpenChange(next)}>
      <DialogContent className="sm:max-w-[440px] overflow-visible">
        <DialogHeader>
          <DialogTitle>{printer ? 'Editar Impressora' : 'Nova Impressora'}</DialogTitle>
          <DialogDescription className="sr-only">
            Formulário de cadastro de impressora
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="printer-name" className="text-xs font-medium">
              Nome
            </Label>
            <Input
              id="printer-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: HP LaserJet Financeiro"
              maxLength={120}
              disabled={saveAction.isLoading}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="printer-serial" className="text-xs font-medium">
              Nº de Série
            </Label>
            <Input
              id="printer-serial"
              value={serialNumber}
              onChange={(e) => setSerialNumber(e.target.value)}
              placeholder="Ex.: BRB1234567"
              maxLength={80}
              className="font-mono text-sm"
              disabled={saveAction.isLoading}
            />
          </div>

          <SectorCombobox
            id="printer-sector"
            value={sector}
            onChange={setSector}
            sectors={sectors}
            disabled={saveAction.isLoading}
            resetKey={`${open}-${printer?.id ?? 'new'}`}
          />

          {error && <p className="text-xs text-destructive font-medium">{error}</p>}

          <DialogFooter className="pt-4 border-t mt-2 flex flex-row justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saveAction.isLoading}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={saveAction.isLoading} loadingText="Salvando...">
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
