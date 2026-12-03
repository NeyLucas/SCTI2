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
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { ArrowDownToLine, ArrowUpFromLine, Minus, Plus, X, Trash2, Package, User } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { useAsyncAction } from "@/hooks/useAsyncAction";

interface BatchAddModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

interface BatchTransaction {
  id: string; // id temporário no carrinho
  item: any;
  type: 'IN' | 'OUT';
  quantity: number;
  isDefective: boolean;
  isTransfer: boolean;
}

export function BatchAddModal({ isOpen, onClose, onSuccess }: BatchAddModalProps) {
  const [type, setType] = useState<'IN' | 'OUT'>('IN');
  const [selectedItem, setSelectedItem] = useState<any | null>(null);
  const [quantity, setQuantity] = useState<number | string>(1);
  const [isDefective, setIsDefective] = useState(false);
  const [isTransfer, setIsTransfer] = useState(false);
  
  // Carrinho / Lote
  const [cart, setCart] = useState<BatchTransaction[]>([]);
  const [globalReason, setGlobalReason] = useState("");
  const [recipient, setRecipient] = useState("");
  const [branchId, setBranchId] = useState("none");
  
  const queryClient = useQueryClient();

  const { data: branches = [] } = useQuery({
    queryKey: ['branches'],
    queryFn: async () => {
      const res = await api.get('/branches');
      return res.data;
    },
    enabled: isOpen,
  });

  const resetForm = () => {
    setType('IN');
    setSelectedItem(null);
    setQuantity(1);
    setIsDefective(false);
    setIsTransfer(false);
    setCart([]);
    setGlobalReason("");
    setRecipient("");
    setBranchId("none");
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const adjustQty = (amount: number) => {
    setQuantity(prev => {
      const current = typeof prev === 'number' ? prev : parseInt(String(prev), 10) || 1;
      return Math.max(1, current + amount);
    });
  };

  const handleAddToCart = () => {
    if (!selectedItem) return;
    const numericQty = typeof quantity === 'number' ? quantity : parseInt(String(quantity), 10) || 0;
    if (numericQty <= 0) {
      toast.error('Informe uma quantidade válida maior que zero!');
      return;
    }
    
    if (type === 'OUT') {
      if (isDefective && selectedItem.qtyDefective < numericQty) {
        toast.error(`Avaria insuficiente de ${selectedItem.name}.`);
        return;
      }
      if (!isDefective && selectedItem.qtyAvailable < numericQty) {
        toast.error(`Quantidade insuficiente de ${selectedItem.name} em estoque.`);
        return;
      }
    } else if (type === 'IN' && isTransfer) {
      if (selectedItem.qtyInUse < numericQty) {
        toast.error(`Quantidade em uso insuficiente de ${selectedItem.name}.`);
        return;
      }
    }

    // Verifica se já existe o mesmo item e tipo no carrinho para agrupar
    const existingIndex = cart.findIndex(c => 
      c.item.id === selectedItem.id && 
      c.type === type && 
      c.isDefective === isDefective && 
      c.isTransfer === isTransfer
    );
    
    if (existingIndex >= 0) {
      const newCart = [...cart];
      newCart[existingIndex].quantity += numericQty;
      
      // Re-valida
      const totalQty = newCart[existingIndex].quantity;
      if (type === 'OUT' && !isDefective && selectedItem.qtyAvailable < totalQty) {
        toast.error(`Quantidade insuficiente em estoque somando ao carrinho.`);
        return;
      }
      if (type === 'OUT' && isDefective && selectedItem.qtyDefective < totalQty) {
        toast.error(`Quantidade com avaria insuficiente somando ao carrinho.`);
        return;
      }
      if (type === 'IN' && isTransfer && selectedItem.qtyInUse < totalQty) {
        toast.error(`Quantidade em uso insuficiente somando ao carrinho.`);
        return;
      }
      setCart(newCart);
    } else {
      setCart([...cart, { id: crypto.randomUUID(), item: selectedItem, type, quantity: numericQty, isDefective, isTransfer }]);
    }

    setSelectedItem(null);
    setQuantity(1);
    setIsDefective(false);
    setIsTransfer(false);
  };

  const removeFromCart = (id: string) => {
    setCart(cart.filter(c => c.id !== id));
  };

  const saveBatchAction = useAsyncAction(async () => {
    if (cart.length === 0) {
      toast.error("O lote está vazio!");
      return;
    }

    const hasAllocations = cart.some(c => c.type === 'OUT' && c.isTransfer);
    if (hasAllocations && !recipient.trim()) {
      toast.error("Informe com quem estão os itens alocados para uso!");
      return;
    }

    try {
      const payload = {
        reason: globalReason,
        recipient: hasAllocations ? recipient.trim() : undefined,
        branchId: hasAllocations && branchId !== 'none' ? branchId : undefined,
        transactions: cart.map(c => ({
          itemId: c.item.id,
          type: c.type,
          quantity: c.quantity,
          isDefective: c.isDefective,
          isTransfer: c.isTransfer
        }))
      };

      await api.post('/inventory/batch-transaction', payload);
      
      toast.success('Lote de movimentação registrado com sucesso!');
      queryClient.invalidateQueries({ queryKey: ['inventoryItems'] });
      queryClient.invalidateQueries({ queryKey: ['inventoryAllocations'] });
      if (onSuccess) onSuccess();
      handleClose();
    } catch (error: any) {
      console.error(error);
      toast.error(error.response?.data?.error || "Erro ao registrar lote");
    }
  });

  const isLoading = saveBatchAction.isLoading;
  const handleSaveBatch = () => saveBatchAction.execute();

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (isLoading && !open) return;
        if (!open) handleClose();
      }}
    >
      <DialogContent className={cn("sm:max-w-[600px] max-h-[90vh] flex flex-col p-0", !selectedItem ? "overflow-visible overflow-y-visible overflow-x-visible" : "")}>
        <DialogHeader className="p-6 pb-2 border-b">
          <DialogTitle>Lançamento em Lote</DialogTitle>
        </DialogHeader>

        <div className={cn("flex-1 flex flex-col gap-4 p-6 pt-2", !selectedItem ? "overflow-visible" : "overflow-y-auto")}>
          
          {/* Adicionador Rápido (Mesmo estilo do QuickAdd) */}
          <div className="bg-muted/30 p-4 rounded-lg border border-border/50 space-y-4">
            
            <div className="grid grid-cols-2 gap-1.5 bg-muted/80 border border-border p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setType('IN')}
                className={cn(
                  "flex items-center justify-center gap-2 py-2 px-3 rounded-md text-sm font-semibold transition-colors border",
                  type === 'IN'
                    ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                    : "bg-transparent border-transparent text-muted-foreground hover:text-foreground hover:bg-background/60"
                )}
              >
                <ArrowDownToLine className={cn("w-4 h-4", type === 'IN' ? "text-white" : "text-emerald-600 dark:text-emerald-400")} />
                Entrada
              </button>
              <button
                type="button"
                onClick={() => setType('OUT')}
                className={cn(
                  "flex items-center justify-center gap-2 py-2 px-3 rounded-md text-sm font-semibold transition-colors border",
                  type === 'OUT'
                    ? "bg-rose-600 text-white border-rose-600 shadow-xs"
                    : "bg-transparent border-transparent text-muted-foreground hover:text-foreground hover:bg-background/60"
                )}
              >
                <ArrowUpFromLine className={cn("w-4 h-4", type === 'OUT' ? "text-white" : "text-rose-600 dark:text-rose-400")} />
                Saída
              </button>
            </div>

            <div className="flex flex-col gap-4 mt-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Item <span className="text-destructive ml-0.5">*</span></Label>
                {!selectedItem ? (
                  <InventorySearchInput onSelect={setSelectedItem} placeholder="Ex: Cabo HDMI..." />
                ) : (
                  <div className="flex items-center justify-between p-2 h-10 border border-primary/50 bg-primary/5 rounded-md">
                    <span className="text-sm font-medium truncate">{selectedItem.name}</span>
                    <Button variant="ghost" size="icon" onClick={() => setSelectedItem(null)} className="h-6 w-6">
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                )}
              </div>

              {selectedItem && (
                <div className="flex flex-col gap-4 animate-in fade-in zoom-in duration-200">
                  <div className="space-y-2">
                    <Label className="text-xs font-medium">Quantidade <span className="text-destructive ml-0.5">*</span></Label>
                    <div className="flex flex-col gap-2">
                      <div className="flex h-10 w-full">
                        <Button variant="outline" className="h-10 w-12 px-0 rounded-r-none border-r-0 shrink-0" onClick={() => adjustQty(-1)} disabled={Number(quantity) <= 1}>
                          <Minus className="w-4 h-4" />
                        </Button>
                        <Input 
                          mask="numeric"
                          className="h-10 flex-1 rounded-none border-x-0 text-center font-bold px-0 focus-visible:ring-0" 
                          value={quantity} 
                          onChange={(e) => {
                            const raw = e.target.value.replace(/\D/g, '');
                            if (raw === '') {
                              setQuantity('');
                              return;
                            }
                            setQuantity(parseInt(raw, 10));
                          }}
                          onBlur={() => {
                            if (!quantity || Number(quantity) < 1) {
                              setQuantity(1);
                            }
                          }}
                        />
                        <Button variant="outline" className="h-10 w-12 px-0 rounded-l-none border-l-0 shrink-0" onClick={() => adjustQty(1)}>
                          <Plus className="w-4 h-4" />
                        </Button>
                      </div>
                      <div className="flex gap-2 w-full">
                        <Button variant="outline" className="h-10 flex-1" onClick={() => adjustQty(5)}>+5</Button>
                        <Button variant="outline" className="h-10 flex-1" onClick={() => adjustQty(10)}>+10</Button>
                        <Button variant="outline" className="h-10 flex-1" onClick={() => adjustQty(50)}>+50</Button>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="flex items-center space-x-2">
                      <Checkbox 
                        id="isDefectiveBatch" 
                        checked={isDefective} 
                        onCheckedChange={(c) => setIsDefective(c as boolean)} 
                        className="w-5 h-5 rounded-md"
                      />
                      <Label htmlFor="isDefectiveBatch" className="text-sm font-medium cursor-pointer">
                        Com Avaria
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox 
                        id="isTransferBatch" 
                        checked={isTransfer} 
                        onCheckedChange={(c) => setIsTransfer(c as boolean)} 
                        className="w-5 h-5 rounded-md"
                      />
                      <Label htmlFor="isTransferBatch" className="text-sm font-medium cursor-pointer">
                        {type === 'IN' ? 'Devolução de Uso' : 'Alocação em Uso'}
                      </Label>
                    </div>
                  </div>

                  <Button 
                    onClick={handleAddToCart} 
                    className={cn("w-full h-11 mt-1 font-semibold text-base", type === 'IN' ? "bg-emerald-600 hover:bg-emerald-700 text-white" : "bg-rose-600 hover:bg-rose-700 text-white")}
                  >
                    Adicionar
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Carrinho */}
          <div className="flex-1 flex flex-col min-h-[200px] border rounded-lg overflow-hidden">
            <div className="bg-muted px-4 py-2 text-xs font-semibold text-muted-foreground uppercase flex items-center justify-between">
              <span>Itens</span><span className="tabular-nums">{cart.length}</span>
            </div>
            
            {cart.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground p-6 opacity-50">
                <Package className="w-12 h-12 mb-2" />
                <p className="text-sm">Seu lote de movimentação está vazio.</p>
                <p className="text-xs">Busque itens acima para adicioná-los.</p>
              </div>
            ) : (
              <ScrollArea className="flex-1 h-full">
                <div className="p-2 space-y-1">
                  {cart.map(c => (
                    <div key={c.id} className="flex items-center justify-between p-2 hover:bg-muted/50 rounded-md group transition-colors border border-transparent hover:border-border">
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "w-8 h-8 rounded-full flex items-center justify-center shrink-0",
                          c.type === 'IN' ? "bg-emerald-500/10 text-emerald-500" : "bg-rose-500/10 text-rose-500"
                        )}>
                          {c.type === 'IN' ? <ArrowDownToLine className="w-4 h-4" /> : <ArrowUpFromLine className="w-4 h-4" />}
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm font-medium">{c.item.name}</span>
                          <span className="text-xs text-muted-foreground flex gap-1">
                            {c.type === 'IN' ? 'Entrada' : 'Saída'} 
                            {c.isDefective && <span className="text-rose-500 font-medium">• Avaria</span>}
                            {c.isTransfer && <span className="text-amber-500 font-medium">• Uso</span>}
                          </span>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-4">
                        <span className="font-bold text-lg">
                          {c.type === 'IN' ? '+' : '-'}{c.quantity}
                        </span>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => removeFromCart(c.id)}
                          className="h-8 w-8 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>

          {cart.some(c => c.type === 'OUT' && c.isTransfer) && (
            <div className="p-3 bg-primary/5 rounded-lg border border-primary/20 space-y-3 animate-in fade-in duration-200">
              <div className="space-y-1">
                <Label htmlFor="batchRecipient" className="text-xs font-semibold text-primary flex items-center gap-1">
                  <User className="w-3.5 h-3.5" />
                  Destinatário <span className="text-destructive ml-0.5">*</span>
                </Label>
                <Input
                  id="batchRecipient"
                  placeholder="Ex: Carlos Silva (Faturamento), Setor Fiscal..."
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  className="h-9 text-sm bg-background"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Filial</Label>
                <Select value={branchId} onValueChange={setBranchId}>
                  <SelectTrigger className="h-8 text-xs bg-background">
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Geral / Sem Filial</SelectItem>
                    {branches.map((b: any) => (
                      <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label className="text-xs font-medium">Motivo / Observação</Label>
            <Input 
              placeholder="Ex: Nota Fiscal 1234, Devolução de materiais, etc."
              value={globalReason}
              onChange={(e) => setGlobalReason(e.target.value)}
            />
          </div>

        </div>

        <div className="p-4 border-t flex justify-end gap-3 bg-muted/20">
          <Button variant="outline" onClick={handleClose} disabled={isLoading}>
            Cancelar
          </Button>
          <Button 
            onClick={handleSaveBatch} 
            disabled={cart.length === 0}
            loading={isLoading}
            loadingText="Processando..."
            className="px-8"
          >
            Confirmar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
