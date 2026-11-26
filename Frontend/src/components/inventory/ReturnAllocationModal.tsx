import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useQueryClient } from "@tanstack/react-query";
import { RotateCcw, ShieldCheck, ShieldAlert, Loader2, Package } from 'lucide-react';

interface ReturnAllocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  allocation: any;
  onSuccess?: () => void;
}

export function ReturnAllocationModal({
  isOpen,
  onClose,
  allocation,
  onSuccess
}: ReturnAllocationModalProps) {
  const queryClient = useQueryClient();
  const [quantity, setQuantity] = useState<number | string>(1);
  const [condition, setCondition] = useState<'GOOD' | 'DEFECTIVE'>('GOOD');
  const [notes, setNotes] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const pendingQty = allocation ? Math.max(0, allocation.quantity - allocation.returnedQuantity) : 0;

  useEffect(() => {
    if (allocation) {
      setQuantity(pendingQty > 0 ? pendingQty : 1);
      setCondition('GOOD');
      setNotes("");
    }
  }, [allocation, pendingQty]);

  if (!allocation) return null;

  const handleReturn = async () => {
    const numQty = typeof quantity === 'number' ? quantity : parseInt(String(quantity), 10) || 0;
    if (numQty <= 0 || numQty > pendingQty) {
      toast.error(`Quantidade deve ser entre 1 e ${pendingQty}`);
      return;
    }

    try {
      setIsLoading(true);
      if (allocation.isTermOnly || allocation.returnViaTermEndpoint) {
        const targetTermId = allocation.termId || allocation.id;
        await api.post(`/terms/${targetTermId}/return`, {
          quantity: numQty,
          returnCondition: condition === 'DEFECTIVE' ? 'Devolvido com avaria' : 'Devolvido em bom estado',
          notes: notes.trim() || undefined
        });
      } else {
        await api.post(`/inventory/allocations/${allocation.id}/return`, {
          quantity: numQty,
          condition,
          notes: notes.trim() || undefined
        });
      }

      toast.success(
        condition === 'GOOD' 
          ? `${numQty}x ${allocation.item?.name || 'Equipamento'} devolvido(s) ao estoque disponível!`
          : `${numQty}x ${allocation.item?.name || 'Equipamento'} devolvido(s) como avariado/defeito.`
      );

      queryClient.invalidateQueries({ queryKey: ['inventoryItems'] });
      queryClient.invalidateQueries({ queryKey: ['inventoryAllocations'] });
      queryClient.invalidateQueries({ queryKey: ['responsibilityTerms'] });
      
      if (onSuccess) onSuccess();
      onClose();
    } catch (error: any) {
      console.error(error);
      toast.error(error.response?.data?.error || "Erro ao registrar devolução.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-md bg-primary/10 text-primary">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle>Devolução de Item ao Estoque</DialogTitle>
              <DialogDescription className="sr-only">
                Devolução de Item ao Estoque
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Card Resumo da Alocação */}
          <div className="p-3 bg-muted/40 rounded-lg border border-border/60 space-y-1.5 text-sm">
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Item:</span>
              <span className="font-semibold text-foreground flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-primary" />
                {allocation.item?.name}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Com quem está:</span>
              <span className="font-medium text-foreground">{allocation.recipient}</span>
            </div>
            {allocation.branch && (
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Filial:</span>
                <span>{allocation.branch.name}</span>
              </div>
            )}
            <div className="flex justify-between items-center pt-1 border-t border-border/50">
              <span className="text-muted-foreground">Pendente de devolução:</span>
              <span className="font-bold text-blue-600 dark:text-blue-400">
                {pendingQty} {pendingQty === 1 ? 'unidade' : 'unidades'}
              </span>
            </div>
          </div>

          {/* Quantidade a devolver */}
          <div className="space-y-1.5">
            <div className="flex justify-between">
              <Label htmlFor="returnQty">Quantidade <span className="text-destructive ml-0.5">*</span></Label>
              <span className="text-xs text-muted-foreground">Máx: {pendingQty}</span>
            </div>
            <div className="flex gap-2 items-center">
              <Input
                id="returnQty"
                mask="numeric"
                value={quantity}
                onChange={(e) => {
                  const raw = e.target.value.replace(/\D/g, '');
                  if (raw === '') {
                    setQuantity('');
                    return;
                  }
                  const val = parseInt(raw, 10);
                  if (val > pendingQty) {
                    setQuantity(pendingQty);
                  } else {
                    setQuantity(val);
                  }
                }}
                onBlur={() => {
                  if (!quantity || Number(quantity) < 1) {
                    setQuantity(1);
                  } else if (Number(quantity) > pendingQty) {
                    setQuantity(pendingQty);
                  }
                }}
                className="w-28 text-center font-semibold"
              />
              {pendingQty > 1 && (
                <div className="flex gap-1.5 flex-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="flex-1 text-xs"
                    onClick={() => setQuantity(1)}
                  >
                    1 un
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="flex-1 text-xs"
                    onClick={() => setQuantity(pendingQty)}
                  >
                    Todas
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Estado de Retorno */}
          <div className="space-y-2">
            <Label>Condição <span className="text-destructive ml-0.5">*</span></Label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setCondition('GOOD')}
                className={`p-3 rounded-lg border text-left flex flex-col gap-1 transition-colors ${
                  condition === 'GOOD'
                    ? 'border-emerald-600 bg-emerald-600/10 text-foreground ring-1 ring-emerald-600'
                    : 'border-input bg-card hover:bg-muted/50 text-foreground'
                }`}
              >
                <div className={`flex items-center gap-1.5 font-semibold text-sm ${condition === 'GOOD' ? 'text-emerald-700 dark:text-emerald-400' : 'text-foreground'}`}>
                  <ShieldCheck className={`w-4 h-4 ${condition === 'GOOD' ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}`} />
                  Em Bom Estado
                </div>
                <span className="text-[11px] leading-tight text-muted-foreground">
                  Retorna para disponível
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCondition('DEFECTIVE')}
                className={`p-3 rounded-lg border text-left flex flex-col gap-1 transition-colors ${
                  condition === 'DEFECTIVE'
                    ? 'border-amber-600 bg-amber-600/10 text-foreground ring-1 ring-amber-600'
                    : 'border-input bg-card hover:bg-muted/50 text-foreground'
                }`}
              >
                <div className={`flex items-center gap-1.5 font-semibold text-sm ${condition === 'DEFECTIVE' ? 'text-amber-700 dark:text-amber-400' : 'text-foreground'}`}>
                  <ShieldAlert className={`w-4 h-4 ${condition === 'DEFECTIVE' ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground'}`} />
                  Com Avaria
                </div>
                <span className="text-[11px] leading-tight text-muted-foreground">
                  Retorna para avaria
                </span>
              </button>
            </div>
          </div>

          {/* Observações */}
          <div className="space-y-1.5">
            <Label htmlFor="returnNotes">Observações da Devolução</Label>
            <Textarea
              id="returnNotes"
              placeholder="Ex: Teclado devolvido em perfeito estado; Fim do contrato temporário..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
            />
          </div>
        </div>

        <DialogFooter className="pt-4 gap-3">
          <Button variant="outline" onClick={onClose} disabled={isLoading}>
            Cancelar
          </Button>
          <Button onClick={handleReturn} disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Processando...
              </>
            ) : (
              <>
                <RotateCcw className="w-4 h-4 mr-2" />
                Confirmar
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
