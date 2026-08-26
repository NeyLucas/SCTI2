import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { InventorySearchInput } from "./InventorySearchInput";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDownToLine, ArrowUpFromLine, Minus, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";

interface QuickAddModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function QuickAddModal({ isOpen, onClose }: QuickAddModalProps) {
  const [type, setType] = useState<'IN' | 'OUT'>('IN');
  const [selectedItem, setSelectedItem] = useState<any | null>(null);
  const [quantity, setQuantity] = useState<number>(1);
  const [reason, setReason] = useState("");
  const [isDefective, setIsDefective] = useState(false);
  const [isTransfer, setIsTransfer] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const queryClient = useQueryClient();

  const resetForm = () => {
    setType('IN');
    setSelectedItem(null);
    setQuantity(1);
    setReason("");
    setIsDefective(false);
    setIsTransfer(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const adjustQty = (amount: number) => {
    setQuantity(prev => Math.max(1, prev + amount));
  };

  const handleSave = async () => {
    if (!selectedItem) {
      toast.error("Selecione um item primeiro!");
      return;
    }
    if (quantity <= 0) {
      toast.error("A quantidade deve ser maior que zero!");
      return;
    }
    
    if (type === 'OUT') {
      if (isDefective && selectedItem.qtyDefective < quantity) {
        toast.error(`Avaria insuficiente. Disponível: ${selectedItem.qtyDefective}`);
        return;
      }
      if (!isDefective && selectedItem.qtyAvailable < quantity) {
        toast.error(`Quantidade insuficiente em estoque. Disponível: ${selectedItem.qtyAvailable}`);
        return;
      }
    } else if (type === 'IN' && isTransfer) {
      if (selectedItem.qtyInUse < quantity) {
        toast.error(`Quantidade em uso insuficiente para devolução. Em uso: ${selectedItem.qtyInUse}`);
        return;
      }
    }

    try {
      setIsLoading(true);
      await api.post('/inventory/transaction', {
        itemId: selectedItem.id,
        type,
        quantity,
        reason,
        isDefective,
        isTransfer
      });
      
      toast.success(type === 'IN' ? 'Entrada registrada com sucesso!' : 'Saída registrada com sucesso!');
      queryClient.invalidateQueries({ queryKey: ['inventoryItems'] });
      handleClose();
    } catch (error: any) {
      console.error(error);
      toast.error(error.response?.data?.error || "Erro ao registrar transação");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Lançamento Rápido</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-6 py-4">
          {/* Tipo de Transação */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-muted p-1 rounded-lg">
            <button
              onClick={() => setType('IN')}
              className={cn(
                "flex items-center justify-center gap-2 py-2 px-3 rounded-md text-sm font-medium transition-all",
                type === 'IN' ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <ArrowDownToLine className="w-4 h-4 text-emerald-500" />
              Entrada
            </button>
            <button
              onClick={() => setType('OUT')}
              className={cn(
                "flex items-center justify-center gap-2 py-2 px-3 rounded-md text-sm font-medium transition-all",
                type === 'OUT' ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <ArrowUpFromLine className="w-4 h-4 text-rose-500" />
              Saída
            </button>
          </div>

          {/* Seleção do Item */}
          <div className="space-y-2">
            <Label>Item do Inventário</Label>
            {!selectedItem ? (
              <InventorySearchInput onSelect={setSelectedItem} />
            ) : (
              <div className="flex items-center justify-between p-3 border rounded-md bg-muted/30">
                <div className="flex flex-col">
                  <span className="text-sm font-medium">{selectedItem.name}</span>
                  <span className="text-xs text-muted-foreground">
                    Estoque Atual: {selectedItem.qtyAvailable}
                  </span>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setSelectedItem(null)} className="h-8 w-8 text-muted-foreground hover:text-destructive">
                  <X className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>

          {/* Quantidade (Só mostra se tiver item selecionado) */}
          {selectedItem && (
            <div className="space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <Label>Quantidade</Label>
              
              <div className="flex items-center gap-3">
                <Button variant="outline" size="icon" onClick={() => adjustQty(-1)} disabled={quantity <= 1} className="h-12 w-12 shrink-0">
                  <Minus className="h-6 w-6" />
                </Button>
                
                <div className="relative flex-1">
                  <Input 
                    type="number" 
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                    className="text-center text-xl font-bold h-12"
                    min={1}
                  />
                </div>

                <Button variant="outline" size="icon" onClick={() => adjustQty(1)} className="h-12 w-12 shrink-0">
                  <Plus className="h-6 w-6" />
                </Button>
              </div>

              {/* Multiplicadores Rápidos */}
              <div className="flex gap-2 justify-center">
                <Button variant="secondary" size="sm" onClick={() => adjustQty(4)} className="flex-1">+5</Button>
                <Button variant="secondary" size="sm" onClick={() => adjustQty(9)} className="flex-1">+10</Button>
                <Button variant="secondary" size="sm" onClick={() => adjustQty(49)} className="flex-1">+50</Button>
              </div>

              {/* Opções Avançadas */}
              <div className="flex flex-col gap-3 py-2 border-y mt-2 border-border/50">
                <div className="flex items-center space-x-2">
                  <Checkbox 
                    id="isDefective" 
                    checked={isDefective} 
                    onCheckedChange={(c) => setIsDefective(c as boolean)} 
                  />
                  <Label htmlFor="isDefective" className="text-sm font-medium cursor-pointer">
                    Item com Avaria (Defeito)
                  </Label>
                </div>
                
                <div className="flex items-center space-x-2">
                  <Checkbox 
                    id="isTransfer" 
                    checked={isTransfer} 
                    onCheckedChange={(c) => setIsTransfer(c as boolean)} 
                  />
                  <Label htmlFor="isTransfer" className="text-sm font-medium cursor-pointer text-muted-foreground">
                    {type === 'IN' ? 'Estava em Uso (Devolução para estoque)' : 'Mover para Em Uso (Alocação)'}
                  </Label>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <Label>Motivo / Observação (Opcional)</Label>
                <Textarea 
                  placeholder={type === 'IN' ? "Ex: Nota Fiscal 1234, Devolução..." : "Ex: Troca para usuário João, Descarte..."}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={2}
                />
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 mt-2">
          <Button variant="outline" onClick={handleClose}>Cancelar</Button>
          <Button 
            onClick={handleSave} 
            disabled={!selectedItem || isLoading}
            className={type === 'IN' ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"}
          >
            {isLoading ? "Salvando..." : type === 'IN' ? "Confirmar Entrada" : "Confirmar Saída"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
