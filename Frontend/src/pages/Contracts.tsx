import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  contractService,
  Contract,
  ContractStats,
} from '@/services/contractService';
import { ContractModal } from '@/components/contracts/ContractModal';
import { ContractDetailsModal } from '@/components/contracts/ContractDetailsModal';
import { FilePreviewModal } from '@/components/common/FilePreviewModal';
import { ExportContractsModal } from '@/components/contracts/ExportContractsModal';
import { useAuth } from '@/store/useAuth';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useAllPermissions } from '@/hooks/usePermissions';
import { useKeyedAsyncAction } from '@/hooks/useAsyncAction';
import { maskCurrency } from '@/lib/masks';
import { downloadFile, cn } from '@/lib/utils';
import { toast } from 'sonner';
import { DataTablePagination, usePagination } from '@/components/common/DataTablePagination';
import {
  FileSignature,
  Plus,
  Search,
  MoreVertical,
  Eye,
  Edit,
  Trash2,
  Download,
  FileText,
  Building2,
  FilterX,
} from 'lucide-react';

function formatSafeDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '-';
  const clean = dateStr.split('T')[0];
  const [y, m, d] = clean.split('-');
  if (y && m && d) return `${d}/${m}/${y}`;
  return dateStr;
}

export function Contracts() {
  const queryClient = useQueryClient();
  const { checkPermission } = useAllPermissions();

  const canCreate = checkPermission('contracts', 'create');
  const canEdit = checkPermission('contracts', 'edit');
  const canDelete = checkPermission('contracts', 'delete');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [cycleFilter, setCycleFilter] = useState('ALL');

  const { user } = useAuth();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingContract, setEditingContract] = useState<Contract | null>(null);

  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedContract, setSelectedContract] = useState<Contract | null>(null);
  const [previewContract, setPreviewContract] = useState<(Contract & { isBlob?: boolean }) | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [contractToDelete, setContractToDelete] = useState<Contract | null>(null);

  const { data: contracts = [], isLoading: isLoadingContracts } = useQuery({
    queryKey: ['contracts'],
    queryFn: () => contractService.getContracts(),
  });

  const { data: stats } = useQuery<ContractStats>({
    queryKey: ['contracts-stats'],
    queryFn: () => contractService.getStats(),
  });

  const createMutation = useMutation({
    mutationFn: (formData: FormData) => contractService.createContract(formData),
    onSuccess: () => {
      toast.success('Contrato cadastrado com sucesso!');
      queryClient.invalidateQueries({ queryKey: ['contracts'] });
      queryClient.invalidateQueries({ queryKey: ['contracts-stats'] });
      queryClient.invalidateQueries({ queryKey: ['dashboardStats'] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, formData }: { id: string; formData: FormData }) =>
      contractService.updateContract(id, formData),
    onSuccess: () => {
      toast.success('Contrato atualizado com sucesso!');
      queryClient.invalidateQueries({ queryKey: ['contracts'] });
      queryClient.invalidateQueries({ queryKey: ['contracts-stats'] });
      queryClient.invalidateQueries({ queryKey: ['dashboardStats'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => contractService.deleteContract(id),
    onSuccess: () => {
      toast.success('Contrato excluído com sucesso.');
      queryClient.invalidateQueries({ queryKey: ['contracts'] });
      queryClient.invalidateQueries({ queryKey: ['contracts-stats'] });
      queryClient.invalidateQueries({ queryKey: ['dashboardStats'] });
      setDeleteConfirmOpen(false);
      setContractToDelete(null);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.error || 'Erro ao excluir contrato.');
    },
  });

  const handleSaveContract = async (formData: FormData) => {
    if (editingContract) {
      await updateMutation.mutateAsync({ id: editingContract.id, formData });
    } else {
      await createMutation.mutateAsync(formData);
    }
  };

  const downloadAction = useKeyedAsyncAction<string>();

  const handleDownloadAttachment = (contract: Contract) => {
    if (!contract.fileUrl || !contract.fileName) return;
    return downloadAction.run(contract.id, async () => {
      await contractService.logDownload(contract.id);
      downloadFile(contract.fileUrl!, contract.fileName!);
    });
  };

  const filteredContracts = useMemo(() => {
    return contracts.filter(contract => {
      if (search.trim()) {
        const q = search.toLowerCase();
        const titleMatch = contract.title?.toLowerCase().includes(q);
        const providerMatch = contract.provider?.toLowerCase().includes(q);
        const numberMatch = contract.contractNumber?.toLowerCase().includes(q);
        const catMatch = contract.category?.toLowerCase().includes(q);
        if (!titleMatch && !providerMatch && !numberMatch && !catMatch) return false;
      }

      if (cycleFilter !== 'ALL' && contract.billingCycle !== cycleFilter) {
        return false;
      }

      const effStatus = contract.effectiveStatus || contract.status;
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'ACTIVE' && effStatus !== 'ACTIVE') return false;
        if (statusFilter === 'EXPIRING' && effStatus !== 'EXPIRING') return false;
        if (statusFilter === 'EXPIRED' && effStatus !== 'EXPIRED') return false;
        if (statusFilter === 'CANCELLED' && effStatus !== 'CANCELLED') return false;
      }

      return true;
    });
  }, [contracts, search, cycleFilter, statusFilter]);

  const {
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedContracts,
  } = usePagination(filteredContracts, 10);

  const hasActiveFilters = search.trim() !== '' || statusFilter !== 'ALL' || cycleFilter !== 'ALL';

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
    setCycleFilter('ALL');
  };

  const currentFiltersSummary = useMemo(() => {
    const parts = [];
    if (cycleFilter !== 'ALL') {
      parts.push(`Periodicidade: ${cycleFilter === 'YEARLY' ? 'Anual' : 'Mensal'}`);
    }
    if (statusFilter !== 'ALL') {
      const label = statusFilter === 'ACTIVE' ? 'Vigentes' : statusFilter === 'EXPIRING' ? 'Vencem em 30d' : statusFilter === 'EXPIRED' ? 'Expirados' : 'Cancelados';
      parts.push(`Situação: ${label}`);
    }
    if (search.trim()) {
      parts.push(`Busca: "${search.trim()}"`);
    }
    return parts.length > 0 ? parts.join(' | ') : 'Todos os contratos';
  }, [cycleFilter, statusFilter, search]);

  const handleExport = async (format: 'pdf' | 'excel') => {
    const { exportContractsReport } = await import('@/services/reportService');
    const result = await exportContractsReport({
      contracts: filteredContracts,
      filtersSummary: currentFiltersSummary,
      currentUser: user ? { name: user.name, email: user.email } : null,
      format,
      totalMonthlyAmount: stats?.totalMonthlyAmount,
      totalYearlyAmount: stats?.totalYearlyAmount,
      preview: format === 'pdf',
    });

    if (format === 'pdf' && result) {
      setPreviewContract({
        id: 'report-contracts',
        title: 'Relatório de Contratos de TI',
        fileUrl: result.blobUrl,
        fileName: result.filename,
        isBlob: true,
      } as any);
    }
  };

  const getStatusBadge = (contract: Contract) => {
    const effStatus = contract.effectiveStatus || contract.status;
    switch (effStatus) {
      case 'ACTIVE':
        return (
          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30">
            Vigente
          </Badge>
        );
      case 'EXPIRING':
        return (
          <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30">
            Vence em 30d
          </Badge>
        );
      case 'EXPIRED':
        return (
          <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30">
            Expirado
          </Badge>
        );
      case 'CANCELLED':
        return (
          <Badge variant="outline" className="text-muted-foreground">
            Cancelado
          </Badge>
        );
      default:
        return <Badge variant="secondary">{effStatus}</Badge>;
    }
  };

  const attentionCount = (stats?.expiringCount || 0) + (stats?.expiredCount || 0);

  return (
    <div className="space-y-6 pb-12 max-w-[1400px] mx-auto">
      {/* Cabeçalho da Página */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Contratos de TI
          </h1>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setExportModalOpen(true)}
            className="gap-2 h-9 px-3.5 text-xs font-medium"
          >
            <Download className="w-4 h-4 text-muted-foreground" />
            Exportar
          </Button>

          {canCreate && (
            <Button
              size="sm"
              onClick={() => {
                setEditingContract(null);
                setIsModalOpen(true);
              }}
              className="gap-1.5 h-9 px-4 text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              Novo Contrato
            </Button>
          )}
        </div>
      </div>

      {/* KPI Strip: Container único dividido por regras de 1px */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-card border border-border rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-border overflow-hidden">
        {/* Célula 1: Custo Mensal Vigente */}
        <div className="p-5 flex flex-col justify-between">
          <span className="text-xs font-medium text-muted-foreground">
            Custo mensal vigente
          </span>
          <div className="mt-2">
            <div className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {maskCurrency(stats?.totalMonthlyAmount || 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Somatório mensal dos contratos ativos
            </p>
          </div>
        </div>

        {/* Célula 2: Custo Anual Vigente */}
        <div className="p-5 flex flex-col justify-between">
          <span className="text-xs font-medium text-muted-foreground">
            Custo anual vigente
          </span>
          <div className="mt-2">
            <div className="text-2xl font-semibold tracking-tight text-primary tabular-nums">
              {maskCurrency(stats?.totalYearlyAmount || 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Projeção anual dos contratos vigentes
            </p>
          </div>
        </div>

        {/* Célula 3: Contratos Vigentes */}
        <div className="p-5 flex flex-col justify-between">
          <span className="text-xs font-medium text-muted-foreground">
            Contratos vigentes
          </span>
          <div className="mt-2">
            <div className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {stats?.activeCount || 0}
              <span className="text-xs font-normal text-muted-foreground ml-1.5">
                de {stats?.totalContracts || 0} totais
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Em plena vigência e execução
            </p>
          </div>
        </div>

        {/* Célula 4: Atenção & Vencimento */}
        <div className={cn("p-5 flex flex-col justify-between", attentionCount > 0 && "bg-amber-500/10 dark:bg-amber-500/20")}>
          <span className={cn("text-xs font-medium", attentionCount > 0 ? "text-amber-800/80 dark:text-amber-300/80" : "text-muted-foreground")}>
            Atenção e vencimento
          </span>
          <div className="mt-2">
            <div className={cn("text-2xl font-semibold tracking-tight tabular-nums", attentionCount > 0 ? "text-amber-600 dark:text-amber-400" : "text-foreground")}>
              {attentionCount}
              <span className={cn("text-xs font-normal ml-1.5", attentionCount > 0 ? "text-amber-800/80 dark:text-amber-300/80" : "text-muted-foreground")}>
                requerem ação
              </span>
            </div>
            <p className={cn("text-xs mt-1 tabular-nums", attentionCount > 0 ? "text-amber-800/80 dark:text-amber-300/80" : "text-muted-foreground")}>
              {stats?.expiringCount || 0} vencendo em 30d • {stats?.expiredCount || 0} vencidos
            </p>
          </div>
        </div>
      </div>

      {/* Barra de Filtros */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 p-3 bg-card border border-border rounded-xl">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
          <Input
            placeholder="Buscar por fornecedor, objeto, contrato..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 h-9 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select value={cycleFilter} onValueChange={setCycleFilter}>
            <SelectTrigger className="w-[155px] h-9 text-xs">
              <SelectValue placeholder="Periodicidade" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Todas Periodicidades</SelectItem>
              <SelectItem value="MONTHLY">Apenas Mensais</SelectItem>
              <SelectItem value="YEARLY">Apenas Anuais</SelectItem>
            </SelectContent>
          </Select>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[150px] h-9 text-xs">
              <SelectValue placeholder="Situação" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Todas Situações</SelectItem>
              <SelectItem value="ACTIVE">Vigentes</SelectItem>
              <SelectItem value="EXPIRING">Vencem em 30d</SelectItem>
              <SelectItem value="EXPIRED">Expirados</SelectItem>
              <SelectItem value="CANCELLED">Cancelados</SelectItem>
            </SelectContent>
          </Select>

          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              className="h-9 px-2.5 text-xs text-muted-foreground hover:text-foreground"
              title="Limpar Filtros"
            >
              <FilterX className="w-4 h-4 mr-1" />
              Limpar
            </Button>
          )}
        </div>
      </div>

      {/* Tabela de Contratos */}
      <div className="border border-border rounded-xl bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[260px]">Objeto / Fornecedor</TableHead>
              <TableHead>N° / Categoria</TableHead>
              <TableHead className="text-right">Valor base</TableHead>
              <TableHead className="text-right">Custo mensal</TableHead>
              <TableHead className="text-right">Custo anual</TableHead>
              <TableHead>Vigência</TableHead>
              <TableHead className="text-center">Documento</TableHead>
              <TableHead className="w-[72px] text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoadingContracts ? (
              [...Array(5)].map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={8} className="py-4 text-center">
                    <div className="h-5 bg-muted/60 rounded" />
                  </TableCell>
                </TableRow>
              ))
            ) : filteredContracts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="py-14 text-center text-muted-foreground">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <FileSignature className="w-8 h-8 text-muted-foreground/40" />
                    <p className="font-semibold text-sm text-foreground">Nenhum contrato encontrado</p>
                    <p className="text-xs text-muted-foreground max-w-xs">
                      {hasActiveFilters
                        ? 'Tente ajustar os filtros de busca para encontrar os registros.'
                        : 'Comece adicionando o primeiro contrato de TI da empresa.'}
                    </p>
                    {canCreate && !hasActiveFilters && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setEditingContract(null);
                          setIsModalOpen(true);
                        }}
                        className="mt-2 text-xs"
                      >
                        <Plus className="w-4 h-4 mr-1" />
                        Cadastrar Contrato
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              paginatedContracts.map(contract => (
                <TableRow
                  key={contract.id}
                  className="cursor-pointer"
                  onClick={e => {
                    const target = e.target as HTMLElement;
                    if (target.closest('button, a, input, [role="menuitem"], .no-row-click')) return;
                    setSelectedContract(contract);
                    setDetailsModalOpen(true);
                  }}
                >
                  {/* Objeto / Fornecedor */}
                  <TableCell>
                    <div className="font-semibold text-foreground text-sm leading-tight">
                      {contract.title}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5">
                      <Building2 className="w-3.5 h-3.5 text-muted-foreground/70 shrink-0" />
                      <span className="truncate max-w-[200px]" title={contract.provider}>
                        {contract.provider}
                      </span>
                    </div>
                  </TableCell>

                  {/* N° / Categoria */}
                  <TableCell>
                    <div className="text-xs font-medium text-foreground tabular-nums">
                      {contract.contractNumber || '-'}
                    </div>
                    <div className="text-xs text-muted-foreground truncate max-w-[150px]">
                      {contract.category || 'Geral'}
                    </div>
                  </TableCell>

                  {/* Periodicidade & Valor Base */}
                  <TableCell className="text-right tabular-nums">
                    <div className="font-semibold text-foreground text-xs">
                      {maskCurrency(contract.amount)}
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      {contract.billingCycle === 'YEARLY' ? 'Anual' : 'Mensal'}
                    </span>
                  </TableCell>

                  {/* Custo Mensal Normalizado */}
                  <TableCell className="text-right tabular-nums font-medium text-xs text-foreground">
                    {maskCurrency(contract.monthlyAmount)}
                  </TableCell>

                  {/* Custo Anual Normalizado */}
                  <TableCell className="text-right tabular-nums font-semibold text-xs text-primary">
                    {maskCurrency(contract.yearlyAmount)}
                  </TableCell>

                  {/* Vigência & Status */}
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      {getStatusBadge(contract)}
                    </div>
                    <div className="text-xs text-muted-foreground tabular-nums mt-0.5">
                      {formatSafeDate(contract.startDate)} →{' '}
                      {contract.endDate ? formatSafeDate(contract.endDate) : 'Indeterm.'}
                    </div>
                  </TableCell>

                  {/* Documento / Anexo */}
                  <TableCell className="text-center no-row-click" onClick={e => e.stopPropagation()}>
                    {contract.fileUrl && contract.fileName ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setPreviewContract(contract)}
                        className="h-8 w-8 text-primary hover:bg-primary/10"
                        title={`Visualizar ${contract.fileName}`}
                        aria-label={`Visualizar ${contract.fileName}`}
                      >
                        <FileText className="w-4 h-4" />
                      </Button>
                    ) : (
                      <span className="text-muted-foreground text-xs">-</span>
                    )}
                  </TableCell>

                  {/* Ações */}
                  <TableCell className="text-right no-row-click" onClick={e => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                          <MoreVertical className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        <DropdownMenuItem
                          onClick={() => {
                            setSelectedContract(contract);
                            setDetailsModalOpen(true);
                          }}
                          className="gap-2 cursor-pointer text-xs"
                        >
                          <Eye className="w-4 h-4 text-muted-foreground" />
                          Ver Detalhes
                        </DropdownMenuItem>

                        {contract.fileUrl && (
                          <>
                            <DropdownMenuItem
                              onClick={() => setPreviewContract(contract)}
                              className="gap-2 cursor-pointer text-xs"
                            >
                              <Eye className="w-4 h-4 text-muted-foreground" />
                              Visualizar Documento
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={downloadAction.isLoading(contract.id)}
                              onClick={() => handleDownloadAttachment(contract)}
                              className="gap-2 cursor-pointer text-xs"
                            >
                              <Download className="w-4 h-4 text-muted-foreground" />
                              Baixar Documento
                            </DropdownMenuItem>
                          </>
                        )}

                        {canEdit && (
                          <DropdownMenuItem
                            onClick={() => {
                              setEditingContract(contract);
                              setIsModalOpen(true);
                            }}
                            className="gap-2 cursor-pointer text-xs"
                          >
                            <Edit className="w-4 h-4 text-muted-foreground" />
                            Editar Contrato
                          </DropdownMenuItem>
                        )}

                        {canDelete && (
                          <DropdownMenuItem
                            onClick={() => {
                              setContractToDelete(contract);
                              setDeleteConfirmOpen(true);
                            }}
                            className="gap-2 cursor-pointer text-xs text-destructive focus:text-destructive"
                          >
                            <Trash2 className="w-4 h-4" />
                            Excluir
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        <DataTablePagination
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          totalItems={totalItems}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          itemLabel="contratos"
        />
      </div>

      <ContractModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingContract(null);
        }}
        onSave={handleSaveContract}
        contract={editingContract}
      />

      <ContractDetailsModal
        isOpen={detailsModalOpen}
        onClose={() => {
          setDetailsModalOpen(false);
          setSelectedContract(null);
        }}
        contract={selectedContract}
        onEdit={canEdit ? (c) => {
          setEditingContract(c);
          setIsModalOpen(true);
        } : undefined}
      />

      <ExportContractsModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        onExport={handleExport}
        filteredCount={filteredContracts.length}
        currentFiltersSummary={currentFiltersSummary}
      />

      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={(open) => {
          setDeleteConfirmOpen(open);
          if (!open) setContractToDelete(null);
        }}
        title="Excluir Contrato"
        description={`Tem certeza que deseja excluir o contrato "${contractToDelete?.title}" (${contractToDelete?.provider})? O histórico de auditoria será mantido permanentemente no banco.`}
        confirmText="Sim, Excluir"
        loadingText="Excluindo..."
        cancelText="Cancelar"
        variant="destructive"
        onConfirm={async () => {
          if (contractToDelete) {
            await deleteMutation.mutateAsync(contractToDelete.id);
          }
        }}
      />

      {/* Visualizador Integrado de Documentos de Contrato (PDF / Imagem) */}
      <FilePreviewModal
        isOpen={!!previewContract}
        onClose={() => setPreviewContract(null)}
        url={previewContract?.fileUrl || null}
        fileName={previewContract?.fileName || 'contrato.pdf'}
        title={`Contrato · ${previewContract?.title}`}
        fileSize={previewContract?.fileSize}
        isBlobCreated={previewContract?.isBlob}
        onDownload={!previewContract?.isBlob && previewContract ? () => handleDownloadAttachment(previewContract) : undefined}
      />
    </div>
  );
}
