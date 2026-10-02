import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  contractService,
  Contract,
  ContractStats,
  BillingCycle,
  ContractStatus,
} from '@/services/contractService';
import { ContractModal } from '@/components/contracts/ContractModal';
import { ContractDetailsModal } from '@/components/contracts/ContractDetailsModal';
import { ContractAuditLogsModal } from '@/components/contracts/ContractAuditLogsModal';
import { ExportContractsModal } from '@/components/contracts/ExportContractsModal';
import { exportContractsReport } from '@/services/reportService';
import { useAuth } from '@/store/useAuth';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { maskCurrency } from '@/lib/masks';
import { downloadFile, cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  FileSignature,
  Plus,
  Search,
  DollarSign,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  MoreVertical,
  Eye,
  Edit,
  Trash2,
  Download,
  FileText,
  History,
  RotateCcw,
  Building2,
  Calendar,
  Layers,
  ArrowUpDown,
  FilterX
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

  // Permissões RBAC específicas do módulo de contratos
  const canCreate = checkPermission('contracts', 'create');
  const canEdit = checkPermission('contracts', 'edit');
  const canDelete = checkPermission('contracts', 'delete');

  // Filtros de busca e visualização
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [cycleFilter, setCycleFilter] = useState('ALL');

  const { user } = useAuth();

  // Estados dos Modais
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingContract, setEditingContract] = useState<Contract | null>(null);

  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedContract, setSelectedContract] = useState<Contract | null>(null);

  const [logsModalOpen, setLogsModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [contractToDelete, setContractToDelete] = useState<Contract | null>(null);

  // Queries TanStack Query
  const { data: contracts = [], isLoading: isLoadingContracts, refetch: refetchContracts } = useQuery({
    queryKey: ['contracts'],
    queryFn: () => contractService.getContracts(),
  });

  const { data: stats, isLoading: isLoadingStats } = useQuery<ContractStats>({
    queryKey: ['contracts-stats'],
    queryFn: () => contractService.getStats(),
  });

  const { data: auditLogs = [], isLoading: isLoadingLogs, refetch: refetchLogs } = useQuery({
    queryKey: ['contracts-logs'],
    queryFn: () => contractService.getLogs(),
    enabled: logsModalOpen,
  });

  // Mutações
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

  const handleDownloadAttachment = async (contract: Contract) => {
    if (!contract.fileUrl || !contract.fileName) return;
    await contractService.logDownload(contract.id);
    downloadFile(contract.fileUrl, contract.fileName);
  };

  // Filtragem dos contratos em memória
  const filteredContracts = useMemo(() => {
    return contracts.filter(contract => {
      // Busca textual
      if (search.trim()) {
        const q = search.toLowerCase();
        const titleMatch = contract.title?.toLowerCase().includes(q);
        const providerMatch = contract.provider?.toLowerCase().includes(q);
        const numberMatch = contract.contractNumber?.toLowerCase().includes(q);
        const catMatch = contract.category?.toLowerCase().includes(q);
        if (!titleMatch && !providerMatch && !numberMatch && !catMatch) return false;
      }

      // Filtro de Periodicidade
      if (cycleFilter !== 'ALL' && contract.billingCycle !== cycleFilter) {
        return false;
      }

      // Filtro de Status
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
    await exportContractsReport({
      contracts: filteredContracts,
      filtersSummary: currentFiltersSummary,
      currentUser: user ? { name: user.name, email: user.email } : null,
      format,
      totalMonthlyAmount: stats?.totalMonthlyAmount,
      totalYearlyAmount: stats?.totalYearlyAmount,
    });
  };

  const getStatusBadge = (contract: Contract) => {
    const effStatus = contract.effectiveStatus || contract.status;
    switch (effStatus) {
      case 'ACTIVE':
        return (
          <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30">
            Vigente
          </Badge>
        );
      case 'EXPIRING':
        return (
          <Badge className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30 animate-pulse">
            Vence em 30d
          </Badge>
        );
      case 'EXPIRED':
        return (
          <Badge className="bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30">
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

  return (
    <div className="space-y-6 pb-12">
      {/* Cabeçalho da Página */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-xs">
              <FileSignature className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-foreground">
                Contratos de TI
              </h1>
              <p className="text-xs text-muted-foreground">
                Gestão estratégica de contratos, fornecedores e controle financeiro de custos vigentes
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setExportModalOpen(true)}
            className="gap-2 text-xs font-semibold"
          >
            <Download className="w-4 h-4 text-muted-foreground" />
            Exportar
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              refetchLogs();
              setLogsModalOpen(true);
            }}
            className="gap-2 text-xs font-semibold"
          >
            <History className="w-4 h-4 text-muted-foreground" />
            Logs de Auditoria
          </Button>

          {canCreate && (
            <Button
              size="sm"
              onClick={() => {
                setEditingContract(null);
                setIsModalOpen(true);
              }}
              className="gap-1.5 shadow-sm text-xs font-bold"
            >
              <Plus className="w-4 h-4" />
              Novo Contrato
            </Button>
          )}
        </div>
      </div>

      {/* 4 Cards de KPI e Somatórios em Tempo Real */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Custo Mensal Total */}
        <Card className="relative overflow-hidden border-emerald-500/20 bg-emerald-500/[0.02]">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/10 blur-2xl -mr-6 -mt-6"></div>
          <CardHeader className="flex flex-row items-center justify-between pb-1 space-y-0">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Custo Mensal Vigente
            </CardTitle>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <DollarSign className="w-4 h-4" />
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="text-2xl font-black tracking-tight text-emerald-600 dark:text-emerald-400">
              {maskCurrency(stats?.totalMonthlyAmount || 0)}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              Somatório real mensal dos contratos ativos
            </p>
          </CardContent>
        </Card>

        {/* Card 2: Custo Anual Total */}
        <Card className="relative overflow-hidden border-primary/20 bg-primary/[0.02]">
          <div className="absolute top-0 right-0 w-24 h-24 bg-primary/10 blur-2xl -mr-6 -mt-6"></div>
          <CardHeader className="flex flex-row items-center justify-between pb-1 space-y-0">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Custo Anual Vigente
            </CardTitle>
            <div className="w-8 h-8 rounded-lg bg-primary/20 text-primary flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="text-2xl font-black tracking-tight text-primary">
              {maskCurrency(stats?.totalYearlyAmount || 0)}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              Projeção anual de todos os contratos vigentes
            </p>
          </CardContent>
        </Card>

        {/* Card 3: Contratos Vigentes */}
        <Card className="relative overflow-hidden border-purple-500/20 bg-purple-500/[0.02]">
          <div className="absolute top-0 right-0 w-24 h-24 bg-purple-500/10 blur-2xl -mr-6 -mt-6"></div>
          <CardHeader className="flex flex-row items-center justify-between pb-1 space-y-0">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Contratos Vigentes
            </CardTitle>
            <div className="w-8 h-8 rounded-lg bg-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
              <FileSignature className="w-4 h-4" />
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="text-2xl font-black tracking-tight text-foreground">
              {stats?.activeCount || 0}
              <span className="text-xs font-normal text-muted-foreground ml-1.5">
                de {stats?.totalContracts || 0} totais
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              Em plena vigência e execução
            </p>
          </CardContent>
        </Card>

        {/* Card 4: Alertas de Vencimento */}
        <Card
          className={cn(
            'relative overflow-hidden transition-colors',
            (stats?.expiringCount || 0) > 0 || (stats?.expiredCount || 0) > 0
              ? 'border-amber-500/30 bg-amber-500/[0.03]'
              : 'border-border bg-card'
          )}
        >
          <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/10 blur-2xl -mr-6 -mt-6"></div>
          <CardHeader className="flex flex-row items-center justify-between pb-1 space-y-0">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Atenção & Vencimento
            </CardTitle>
            <div
              className={cn(
                'w-8 h-8 rounded-lg flex items-center justify-center shrink-0',
                (stats?.expiringCount || 0) > 0 || (stats?.expiredCount || 0) > 0
                  ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                  : 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
              )}
            >
              {(stats?.expiringCount || 0) > 0 || (stats?.expiredCount || 0) > 0 ? (
                <AlertTriangle className="w-4 h-4" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="text-2xl font-black tracking-tight text-foreground">
              {(stats?.expiringCount || 0) + (stats?.expiredCount || 0)}
              <span className="text-xs font-normal text-muted-foreground ml-1.5">
                requerem ação
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              {stats?.expiringCount || 0} vencendo em 30d • {stats?.expiredCount || 0} vencidos
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Barra de Filtros */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 p-3.5 bg-card border rounded-xl shadow-xs">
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
          {/* Filtro de Periodicidade */}
          <Select value={cycleFilter} onValueChange={setCycleFilter}>
            <SelectTrigger className="w-[140px] h-9 text-xs">
              <SelectValue placeholder="Periodicidade" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Todas Periodicidades</SelectItem>
              <SelectItem value="MONTHLY">Apenas Mensais</SelectItem>
              <SelectItem value="YEARLY">Apenas Anuais</SelectItem>
            </SelectContent>
          </Select>

          {/* Filtro de Status */}
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[140px] h-9 text-xs">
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
              className="h-9 px-2 text-xs text-muted-foreground hover:text-foreground"
              title="Limpar Filtros"
            >
              <FilterX className="w-4 h-4 mr-1" />
              Limpar
            </Button>
          )}
        </div>
      </div>

      {/* Tabela de Contratos */}
      <div className="border rounded-xl bg-card overflow-hidden shadow-xs">
        <Table>
          <TableHeader className="bg-muted/40">
            <TableRow>
              <TableHead className="w-[260px] text-xs font-bold">Objeto / Fornecedor</TableHead>
              <TableHead className="text-xs font-bold">N° / Categoria</TableHead>
              <TableHead className="text-xs font-bold">Valor Base</TableHead>
              <TableHead className="text-xs font-bold">Custo Mensal</TableHead>
              <TableHead className="text-xs font-bold">Custo Anual</TableHead>
              <TableHead className="text-xs font-bold">Vigência</TableHead>
              <TableHead className="text-xs font-bold text-center">Documento</TableHead>
              <TableHead className="w-[80px] text-right text-xs font-bold">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoadingContracts ? (
              [...Array(5)].map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={8} className="py-4 text-center">
                    <div className="h-6 bg-muted/50 rounded animate-pulse"></div>
                  </TableCell>
                </TableRow>
              ))
            ) : filteredContracts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="py-16 text-center text-muted-foreground">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <FileSignature className="w-10 h-10 text-muted-foreground/40" />
                    <p className="font-semibold text-sm">Nenhum contrato encontrado</p>
                    <p className="text-xs text-muted-foreground/80 max-w-xs">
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
              filteredContracts.map(contract => (
                <TableRow
                  key={contract.id}
                  className="hover:bg-muted/30 transition-colors cursor-pointer"
                  onClick={e => {
                    const target = e.target as HTMLElement;
                    if (target.closest('button, a, input, [role="menuitem"], .no-row-click')) return;
                    setSelectedContract(contract);
                    setDetailsModalOpen(true);
                  }}
                >
                  {/* Objeto / Fornecedor */}
                  <TableCell className="py-3">
                    <div className="font-bold text-foreground text-sm leading-tight">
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
                  <TableCell className="py-3">
                    <div className="text-xs font-mono font-medium text-foreground">
                      {contract.contractNumber || '-'}
                    </div>
                    <div className="text-[11px] text-muted-foreground truncate max-w-[150px]">
                      {contract.category || 'Geral'}
                    </div>
                  </TableCell>

                  {/* Periodicidade & Valor Base */}
                  <TableCell className="py-3">
                    <div className="font-bold text-foreground text-xs">
                      {maskCurrency(contract.amount)}
                    </div>
                    <Badge variant="outline" className="text-[9px] px-1.5 py-0 mt-0.5">
                      {contract.billingCycle === 'YEARLY' ? 'Anual' : 'Mensal'}
                    </Badge>
                  </TableCell>

                  {/* Custo Mensal Normalizado */}
                  <TableCell className="py-3 font-mono font-bold text-xs text-emerald-600 dark:text-emerald-400">
                    {maskCurrency(contract.monthlyAmount)}
                  </TableCell>

                  {/* Custo Anual Normalizado */}
                  <TableCell className="py-3 font-mono font-bold text-xs text-primary">
                    {maskCurrency(contract.yearlyAmount)}
                  </TableCell>

                  {/* Vigência & Status */}
                  <TableCell className="py-3">
                    <div className="flex items-center gap-1.5">
                      {getStatusBadge(contract)}
                    </div>
                    <div className="text-[11px] text-muted-foreground font-mono mt-0.5">
                      {formatSafeDate(contract.startDate)} →{' '}
                      {contract.endDate ? formatSafeDate(contract.endDate) : 'Indeterm.'}
                    </div>
                  </TableCell>

                  {/* Documento / Anexo */}
                  <TableCell className="py-3 text-center no-row-click" onClick={e => e.stopPropagation()}>
                    {contract.fileUrl && contract.fileName ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDownloadAttachment(contract)}
                        className="h-8 px-2 text-xs font-medium text-primary hover:bg-primary/10 gap-1.5"
                        title={`Baixar ${contract.fileName}`}
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline truncate max-w-[100px]">
                          {contract.fileName.split('.').pop()?.toUpperCase()}
                        </span>
                        <Download className="w-3.5 h-3.5" />
                      </Button>
                    ) : (
                      <span className="text-muted-foreground text-xs">-</span>
                    )}
                  </TableCell>

                  {/* Ações */}
                  <TableCell className="py-3 text-right no-row-click" onClick={e => e.stopPropagation()}>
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
                          <DropdownMenuItem
                            onClick={() => handleDownloadAttachment(contract)}
                            className="gap-2 cursor-pointer text-xs"
                          >
                            <Download className="w-4 h-4 text-muted-foreground" />
                            Baixar Documento
                          </DropdownMenuItem>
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
      </div>

      {/* Modal de Criação / Edição */}
      <ContractModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingContract(null);
        }}
        onSave={handleSaveContract}
        contract={editingContract}
      />

      {/* Modal de Detalhes */}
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

      {/* Modal de Logs de Auditoria */}
      <ContractAuditLogsModal
        isOpen={logsModalOpen}
        onClose={() => setLogsModalOpen(false)}
        logs={auditLogs}
        isLoading={isLoadingLogs}
      />

      {/* Modal de Exportação (PDF / Excel) */}
      <ExportContractsModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        onExport={handleExport}
        filteredCount={filteredContracts.length}
        currentFiltersSummary={currentFiltersSummary}
      />

      {/* Confirmação de Exclusão */}
      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title="Excluir Contrato"
        description={`Tem certeza que deseja excluir o contrato "${contractToDelete?.title}" (${contractToDelete?.provider})? O histórico de auditoria será mantido permanentemente no banco.`}
        confirmText="Sim, Excluir"
        cancelText="Cancelar"
        variant="destructive"
        onConfirm={() => {
          if (contractToDelete) {
            deleteMutation.mutate(contractToDelete.id);
          }
        }}
      />
    </div>
  );
}
