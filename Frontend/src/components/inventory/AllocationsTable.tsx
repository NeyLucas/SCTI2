import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ReturnAllocationModal } from './ReturnAllocationModal';
import { 
  Search, 
  RotateCcw, 
  CheckCircle2, 
  Clock, 
  User, 
  Package, 
  Building2, 
  Loader2, 
  Filter, 
  AlertCircle,
  Calendar,
  FileText
} from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { usePermissions } from '@/hooks/usePermissions';
import { toast } from 'sonner';
import { generateResponsibilityTermPdf } from '@/services/reportService';

interface AllocationsTableProps {
  initialItemId?: string;
}

export function AllocationsTable({ initialItemId }: AllocationsTableProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("IN_USE");
  const [branchFilter, setBranchFilter] = useState("ALL");
  const [selectedAllocationForReturn, setSelectedAllocationForReturn] = useState<any>(null);
  const { canEdit } = usePermissions("inventory");

  const handleDownloadTermPdf = async (term: any) => {
    try {
      toast.loading('Gerando PDF...', { id: 'alloc-term-pdf' });
      await generateResponsibilityTermPdf(term);
      toast.success('PDF baixado com sucesso!', { id: 'alloc-term-pdf' });
    } catch (err) {
      console.error(err);
      toast.error('Erro ao gerar PDF do termo', { id: 'alloc-term-pdf' });
    }
  };

  // Busca filiais para o filtro
  const { data: branches = [] } = useQuery({
    queryKey: ['branches'],
    queryFn: async () => {
      const res = await api.get('/branches');
      return res.data;
    }
  });

  // Busca alocações com filtros
  const { data: allocations = [], isLoading, refetch } = useQuery({
    queryKey: ['inventoryAllocations', statusFilter, branchFilter, search, initialItemId],
    queryFn: async () => {
      const params: any = {};
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (branchFilter !== 'ALL') params.branchId = branchFilter;
      if (search.trim()) params.search = search.trim();
      if (initialItemId) params.itemId = initialItemId;

      const res = await api.get('/inventory/allocations', { params });
      return res.data;
    }
  });

  const formatDateTime = (dateStr: string | null) => {
    if (!dateStr) return "-";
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
    <div className="space-y-4">
      {/* Barra de Filtros e Busca */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex flex-1 flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
            <Input
              placeholder="Buscar por colaborador, item ou observação..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <div className="w-full sm:w-48">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="IN_USE">Em Aberto (Em Uso)</SelectItem>
                <SelectItem value="RETURNED">Devolvidos</SelectItem>
                <SelectItem value="ALL">Todos os Registros</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="w-full sm:w-44">
            <Select value={branchFilter} onValueChange={setBranchFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Filial" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todas as Filiais</SelectItem>
                {branches.map((b: any) => (
                  <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Tabela de Alocações */}
      <div className="border rounded-lg bg-card overflow-hidden shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30">
              <TableHead>Item do Inventário</TableHead>
              <TableHead>Com quem está (Destinatário)</TableHead>
              <TableHead className="hidden md:table-cell">Filial</TableHead>
              <TableHead className="text-center">Quantidade</TableHead>
              <TableHead className="hidden lg:table-cell">Data da Saída</TableHead>
              <TableHead className="text-center">Status</TableHead>
              <TableHead className="hidden xl:table-cell">Entregue por</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-12">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Loader2 className="w-6 h-6 animate-spin text-primary" />
                    <span className="text-sm text-muted-foreground">Carregando saídas e custódias...</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : allocations.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-12">
                  <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                    <Package className="w-8 h-8 stroke-1" />
                    <p className="font-medium text-foreground">Nenhuma saída encontrada</p>
                    <p className="text-xs">
                      {statusFilter === 'IN_USE' 
                        ? 'Não há nenhum item em aberto sob custódia no momento.' 
                        : 'Nenhum registro corresponde aos filtros selecionados.'}
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              allocations.map((alloc: any) => {
                const pendingQty = Math.max(0, alloc.quantity - alloc.returnedQuantity);
                const isFullyReturned = alloc.status === 'RETURNED' || pendingQty === 0;

                return (
                  <TableRow key={alloc.id} className="hover:bg-muted/40 transition-colors">
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-semibold text-foreground flex items-center gap-1.5">
                          {alloc.item?.name}
                          {alloc.isDefective && (
                            <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-300 dark:border-amber-700">
                              c/ avaria
                            </Badge>
                          )}
                        </span>
                        {alloc.item?.category && (
                          <span className="text-xs text-muted-foreground">
                            {alloc.item.category.name}
                          </span>
                        )}
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold shrink-0">
                          {alloc.recipient.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="flex flex-col">
                          <span className="font-medium text-foreground leading-tight">
                            {alloc.recipient}
                          </span>
                          {alloc.notes && (
                            <span className="text-xs text-muted-foreground truncate max-w-[180px]" title={alloc.notes}>
                              {alloc.notes}
                            </span>
                          )}
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                      {alloc.branch ? (
                        <span className="flex items-center gap-1">
                          <Building2 className="w-3.5 h-3.5 text-muted-foreground/70" />
                          {alloc.branch.name}
                        </span>
                      ) : (
                        <span className="text-muted-foreground/60 italic">Geral</span>
                      )}
                    </TableCell>

                    <TableCell className="text-center">
                      {isFullyReturned ? (
                        <span className="text-sm font-medium text-muted-foreground">
                          {alloc.quantity} un
                        </span>
                      ) : (
                        <div className="flex flex-col items-center">
                          <span className="text-sm font-bold text-blue-600 dark:text-blue-400">
                            {pendingQty} em uso
                          </span>
                          {alloc.quantity > pendingQty && (
                            <span className="text-[10px] text-muted-foreground">
                              (de {alloc.quantity} un)
                            </span>
                          )}
                        </div>
                      )}
                    </TableCell>

                    <TableCell className="hidden lg:table-cell text-xs text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {formatDateTime(alloc.checkoutDate)}
                      </div>
                      {alloc.returnDate && (
                        <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5">
                          Devolvido: {formatDateTime(alloc.returnDate)}
                        </div>
                      )}
                    </TableCell>

                    <TableCell className="text-center">
                      {isFullyReturned ? (
                        <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20">
                          <CheckCircle2 className="w-3 h-3 mr-1" /> Devolvido
                        </Badge>
                      ) : alloc.returnedQuantity > 0 ? (
                        <Badge className="bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30 hover:bg-purple-500/20">
                          <Clock className="w-3 h-3 mr-1" /> Parcial ({pendingQty} rest.)
                        </Badge>
                      ) : (
                        <Badge className="bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30 hover:bg-blue-500/20">
                          <Clock className="w-3 h-3 mr-1" /> Em Uso
                        </Badge>
                      )}
                    </TableCell>

                    <TableCell className="hidden xl:table-cell text-xs text-muted-foreground">
                      {alloc.user?.name || "TI"}
                      {alloc.returnedByUser && (
                        <div className="text-[10px] text-muted-foreground/70">
                          Baixa: {alloc.returnedByUser.name}
                        </div>
                      )}
                    </TableCell>

                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {alloc.term && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleDownloadTermPdf(alloc.term)}
                            className="h-8 px-2 text-xs gap-1 border-primary/30 hover:bg-primary/5 hover:text-primary"
                            title="Baixar Termo de Responsabilidade em PDF"
                          >
                            <FileText className="w-3.5 h-3.5 text-primary" />
                            Termo
                          </Button>
                        )}
                        {!isFullyReturned && canEdit ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedAllocationForReturn(alloc)}
                            className="h-8 border-primary/40 text-primary hover:bg-primary/10 hover:text-primary transition-colors text-xs font-medium"
                          >
                            <RotateCcw className="w-3.5 h-3.5 mr-1" />
                            Devolver
                          </Button>
                        ) : (
                          !alloc.term && <span className="text-xs text-muted-foreground/50">Concluído</span>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Modal de Devolução */}
      {selectedAllocationForReturn && (
        <ReturnAllocationModal
          isOpen={!!selectedAllocationForReturn}
          onClose={() => setSelectedAllocationForReturn(null)}
          allocation={selectedAllocationForReturn}
          onSuccess={() => refetch()}
        />
      )}
    </div>
  );
}
