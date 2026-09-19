import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { ReturnAllocationModal } from './ReturnAllocationModal';
import { 
  Package, 
  User, 
  Building2, 
  Calendar, 
  RotateCcw, 
  ArrowUpRight, 
  Loader2, 
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { usePermissions } from '@/hooks/usePermissions';

interface ItemDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: any;
  onAllocateMore?: (item: any) => void;
}

export function ItemDetailsModal({
  isOpen,
  onClose,
  item,
  onAllocateMore
}: ItemDetailsModalProps) {
  const [selectedAllocationForReturn, setSelectedAllocationForReturn] = useState<any>(null);
  const { canEdit } = usePermissions("inventory");

  // Busca alocações ativas deste item específico
  const { data: allocations = [], isLoading, refetch } = useQuery({
    queryKey: ['inventoryAllocations', 'item-active', item?.id],
    queryFn: async () => {
      if (!item?.id) return [];
      const res = await api.get('/inventory/allocations', {
        params: { itemId: item.id, status: 'IN_USE' }
      });
      return res.data;
    },
    enabled: !!item?.id && isOpen
  });

  if (!item) return null;

  const formatDate = (dateStr: string) => {
    try {
      const str = String(dateStr).trim();
      if (/^\d{4}-\d{2}-\d{2}T00:00:00/.test(str)) {
        const [y, m, d] = str.substring(0, 10).split('-').map(Number);
        return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
      }
      return format(new Date(dateStr), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });
    } catch {
      return dateStr;
    }
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="w-[95vw] sm:max-w-2xl p-0 gap-0 overflow-hidden rounded-xl border border-border/50 shadow-2xl">
          <DialogHeader className="p-4 sm:p-6 pb-3 border-b border-border/50 bg-muted/20 flex flex-row items-center gap-3">
            <div className="p-2.5 rounded-lg bg-primary/10 text-primary shrink-0">
              <Package className="w-6 h-6" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <DialogTitle className="text-xl font-bold text-foreground truncate">
                  {item.name}
                </DialogTitle>
                {item.category && (
                  <Badge variant="secondary" className="text-xs font-normal">
                    {item.category.name}
                  </Badge>
                )}
              </div>
              <DialogDescription className="sr-only">
                Detalhes patrimoniais e controle de custódia
              </DialogDescription>
            </div>
          </DialogHeader>

          <ScrollArea className="max-h-[75vh] w-full">
            <div className="p-4 sm:p-6 space-y-6">
              {/* Grid de Saldos */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-lg bg-muted/20 border border-border/40 text-center">
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                    Total Geral
                  </span>
                  <span className="text-xl font-extrabold text-foreground mt-1 block">
                    {item.qtyTotal}
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-center">
                  <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider block">
                    Disponível
                  </span>
                  <span className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1 block">
                    {item.qtyAvailable}
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-center">
                  <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider block">
                    C/ Avaria
                  </span>
                  <span className="text-xl font-extrabold text-amber-600 dark:text-amber-400 mt-1 block">
                    {item.qtyDefective}
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20 text-center">
                  <span className="text-[11px] font-semibold text-blue-700 dark:text-blue-400 uppercase tracking-wider block">
                    Em Uso
                  </span>
                  <span className="text-xl font-extrabold text-blue-600 dark:text-blue-400 mt-1 block">
                    {item.qtyInUse}
                  </span>
                </div>
              </div>

              {/* Descrição do Item */}
              {item.description && (
                <div className="p-3 rounded-lg bg-muted/10 border border-border/30">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                    Descrição
                  </span>
                  <p className="text-sm text-foreground/90 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              )}

              {/* Seção de Custódia / Em Uso */}
              <div className="space-y-3 pt-2 border-t border-border/50">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-foreground flex items-center gap-1.5">
                      <User className="w-4 h-4 text-primary" />
                      Custódia Ativa (Com quem está)
                    </h4>
                    <p className="text-xs text-muted-foreground">
                      Colaboradores e setores atualmente com este item em mãos
                    </p>
                  </div>

                  {canEdit && onAllocateMore && item.qtyAvailable > 0 && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        onClose();
                        onAllocateMore(item);
                      }}
                      className="text-xs h-7 gap-1"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" />
                      Nova Saída
                    </Button>
                  )}
                </div>

                {isLoading ? (
                  <div className="flex items-center justify-center py-6 gap-2 text-muted-foreground text-xs">
                    <Loader2 className="w-4 h-4 animate-spin text-primary" />
                    Carregando alocações...
                  </div>
                ) : allocations.length === 0 ? (
                  <div className="p-4 rounded-lg bg-muted/20 border border-border/40 text-center text-xs text-muted-foreground">
                    <CheckCircle2 className="w-5 h-5 mx-auto mb-1 text-muted-foreground/60" />
                    {item.qtyInUse > 0 
                      ? `${item.qtyInUse} unidade(s) registrada(s) em uso sem atribuição nominal nominal (registros antigos).` 
                      : 'Nenhuma unidade deste item está em uso no momento.'}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {allocations.map((alloc: any) => {
                      const pendingQty = Math.max(0, alloc.quantity - alloc.returnedQuantity);
                      if (pendingQty === 0) return null;

                      return (
                        <div
                          key={alloc.id}
                          className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-3 rounded-lg border border-border/60 bg-card hover:bg-muted/30 transition-colors gap-3"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold shrink-0">
                              {alloc.recipient.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-sm text-foreground">
                                  {alloc.recipient}
                                </span>
                                <Badge variant="outline" className="text-[10px] text-blue-600 dark:text-blue-400">
                                  {pendingQty} {pendingQty === 1 ? 'unidade' : 'unidades'}
                                </Badge>
                              </div>
                              <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                                <span className="flex items-center gap-1">
                                  <Calendar className="w-3 h-3" />
                                  {formatDate(alloc.checkoutDate)}
                                </span>
                                {alloc.branch && (
                                  <span className="flex items-center gap-1">
                                    <Building2 className="w-3 h-3" />
                                    {alloc.branch.name}
                                  </span>
                                )}
                              </div>
                              {alloc.notes && (
                                <p className="text-[11px] text-muted-foreground/80 mt-1 italic">
                                  "{alloc.notes}"
                                </p>
                              )}
                            </div>
                          </div>

                          {canEdit && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setSelectedAllocationForReturn(alloc)}
                              className="h-7 text-xs border-primary/40 text-primary hover:bg-primary/10 hover:text-primary shrink-0 self-end sm:self-center"
                            >
                              <RotateCcw className="w-3 h-3 mr-1" />
                              Devolver
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* Modal de Devolução quando disparado de dentro dos detalhes */}
      {selectedAllocationForReturn && (
        <ReturnAllocationModal
          isOpen={!!selectedAllocationForReturn}
          onClose={() => setSelectedAllocationForReturn(null)}
          allocation={selectedAllocationForReturn}
          onSuccess={() => refetch()}
        />
      )}
    </>
  );
}
