import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { 
  FileText, 
  Search, 
  Download, 
  Filter,
  RotateCcw, 
  Edit, 
  Trash2, 
  Smartphone, 
  Laptop, 
  ScanBarcode, 
  Box, 
  UploadCloud, 
  FileCheck, 
  X, 
  Loader2, 
  MoreHorizontal,
  Package,
  Clock
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DetailsModal } from '@/components/ui/details-modal';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { ExportReportModal, FilterOptions } from '@/components/reports/ExportReportModal';
import { ReturnAllocationModal } from './ReturnAllocationModal';
import { isValidCpf, isValidEmail, isValidPhone } from '@/lib/masks';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { downloadFile } from '@/lib/utils';
import { DataTablePagination, usePagination } from '@/components/common/DataTablePagination';
import { FilePreviewModal } from '@/components/common/FilePreviewModal';
import { usePermissions } from '@/hooks/usePermissions';
import { useAuth } from '@/store/useAuth';
import { useAsyncAction } from '@/hooks/useAsyncAction';

interface TermsTabProps {
  branches?: any[];
  categories?: any[];
}

export function TermsTab({ branches = [], categories = [] }: TermsTabProps) {
  const { canEdit: canEditTerm, canDelete: canDeleteTerm, canAttachSigned, canReturn: canReturnTerm } = usePermissions("terms");
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  // Filtros
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [signatureFilter, setSignatureFilter] = useState('ALL');
  const [itemFilter, setItemFilter] = useState('ALL');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Modal de devolução unificado via ReturnAllocationModal
  const [allocationToReturn, setAllocationToReturn] = useState<any | null>(null);

  // Modal de visualização integrada de PDFs e Imagens
  const [previewFile, setPreviewFile] = useState<{
    url: string;
    fileName: string;
    title: string;
    isBlob?: boolean;
    fileSize?: string;
  } | null>(null);

  // Modal de exportação
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

  // Busca filiais da API caso não venham via props
  const { data: fetchedBranches = [] } = useQuery<any[]>({
    queryKey: ['branches'],
    queryFn: async () => {
      const res = await api.get('/branches');
      return res.data;
    },
    enabled: branches.length === 0,
  });

  // Busca categorias de inventário da API caso não venham via props
  const { data: fetchedCategories = [] } = useQuery<any[]>({
    queryKey: ['inventoryCategories'],
    queryFn: async () => {
      const res = await api.get('/inventory/categories');
      return res.data;
    },
    enabled: categories.length === 0,
  });

  // Busca itens/dispositivos para o filtro de Dispositivo (sem depender de inventory:view)
  const { data: inventoryItems = [] } = useQuery<any[]>({
    queryKey: ['termDevices'],
    queryFn: async () => {
      const res = await api.get('/terms/devices');
      return res.data;
    },
  });

  const branchList = branches.length > 0 ? branches : fetchedBranches;
  const categoryList = categories.length > 0 ? categories : fetchedCategories;

  const sortedBranches = [...branchList].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  const sortedCategories = [...categoryList].sort((a, b) => (a.name || '').localeCompare(b.name || ''));

  // Modais de Edição e Exclusão
  const [termToDelete, setTermToDelete] = useState<string | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [termToEdit, setTermToEdit] = useState<any | null>(null);
  const [editFormData, setEditFormData] = useState<any>({});
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);

  // Modal de upload do termo assinado
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [termToUpload, setTermToUpload] = useState<any | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadNotes, setUploadNotes] = useState('');
  const [isUploadingSigned, setIsUploadingSigned] = useState(false);

  // Confirmação de remoção de termo assinado
  const [removeSignedConfirmOpen, setRemoveSignedConfirmOpen] = useState(false);
  const [termToRemoveSigned, setTermToRemoveSigned] = useState<any | null>(null);
  const [isRemovingSigned, setIsRemovingSigned] = useState(false);
  const [selectedTermDetails, setSelectedTermDetails] = useState<any | null>(null);

  // Busca termos
  const { data: terms = [], isLoading, refetch } = useQuery<any[]>({
    queryKey: ['responsibilityTerms', statusFilter, branchFilter, categoryFilter, signatureFilter, search],
    queryFn: async () => {
      const res = await api.get('/terms', {
        params: {
          status: statusFilter,
          branchId: branchFilter,
          category: categoryFilter,
          signatureStatus: signatureFilter,
          search: search.trim() || undefined,
        },
      });
      return res.data;
    },
  });

  // Deep-link ?view=<termId> vindo da Busca Global
  useEffect(() => {
    const viewId = searchParams.get('view');
    if (!viewId || isLoading) return;

    const clearViewParam = () => {
      const next = new URLSearchParams(searchParams);
      next.delete('view');
      setSearchParams(next, { replace: true });
    };

    const match = terms.find((t: any) => t.id === viewId || t.authCode === viewId);
    if (match) {
      setSelectedTermDetails(match);
      clearViewParam();
      return;
    }

    let cancelled = false;
    api
      .get(`/terms/${encodeURIComponent(viewId)}`)
      .then((res) => {
        if (!cancelled && res.data) {
          setSelectedTermDetails(res.data);
        }
      })
      .catch(() => {
        // Termo inexistente ou sem acesso
      })
      .finally(() => {
        if (!cancelled) clearViewParam();
      });

    return () => {
      cancelled = true;
    };
  }, [searchParams, setSearchParams, terms, isLoading]);

  // Filtra localmente por Dispositivo (Item)
  const filteredTerms = terms.filter((term: any) => {
    if (itemFilter !== 'ALL') {
      if (term.allocation?.itemId && term.allocation.itemId !== itemFilter) return false;
      if (!term.allocation?.itemId && term.deviceName) {
        const matchingItem = inventoryItems.find((it: any) => it.id === itemFilter);
        if (matchingItem && !term.deviceName.toLowerCase().includes(matchingItem.name.toLowerCase())) {
          return false;
        }
      }
    }
    return true;
  });

  const { paginatedItems: paginatedTerms, ...pagination } = usePagination(filteredTerms, 10);

  const handlePreviewPdf = async (term: any) => {
    try {
      const { generateResponsibilityTermPdf } = await import('@/services/reportService');
      const result = await generateResponsibilityTermPdf(term, { preview: true });
      if (result) {
        setPreviewFile({
          url: result.blobUrl,
          fileName: result.filename,
          title: `Termo de Responsabilidade · ${term.recipientName || 'Colaborador'}`,
          isBlob: true,
        });
      }
    } catch (error) {
      console.error(error);
      toast.error('Erro ao gerar visualização do termo.');
    }
  };

  const handlePreviewSignedTerm = (term: any) => {
    if (!term.signedFileUrl) return;
    const cleanName = term.signedFileName || `Termo_Assinado_${term.authCode || term.id}.pdf`;
    setPreviewFile({
      url: term.signedFileUrl,
      fileName: cleanName,
      title: `Termo Assinado · ${term.recipientName || 'Colaborador'}`,
      isBlob: false,
    });
  };

  const handleOpenUploadModal = (term: any) => {
    setTermToUpload(term);
    setSelectedFile(null);
    setUploadNotes(term.signedNotes || '');
    setUploadModalOpen(true);
  };

  const handleUploadSignedTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!termToUpload) return;
    if (!selectedFile) {
      toast.error('Por favor, selecione o arquivo do termo assinado.');
      return;
    }

    try {
      setIsUploadingSigned(true);
      const formData = new FormData();
      formData.append('file', selectedFile);
      if (uploadNotes.trim()) {
        formData.append('notes', uploadNotes.trim());
      }

      await api.post(`/terms/${termToUpload.id}/signed-term`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      toast.success('Termo assinado anexado e arquivado com sucesso!');
      queryClient.invalidateQueries({ queryKey: ['responsibilityTerms'] });
      setUploadModalOpen(false);
      setSelectedFile(null);
      setUploadNotes('');
      setTermToUpload(null);
    } catch (error: any) {
      console.error(error);
      const msg = error.response?.data?.error || 'Erro ao anexar termo assinado.';
      toast.error(msg);
    } finally {
      setIsUploadingSigned(false);
    }
  };

  const handleDownloadSignedTerm = (term: any) => {
    if (!term.signedFileUrl) return;
    const cleanName = term.signedFileName || `Termo_Assinado_${term.authCode || term.id}.pdf`;
    downloadFile(term.signedFileUrl, cleanName);
  };

  const handleOpenRemoveSignedModal = (term: any) => {
    setTermToRemoveSigned(term);
    setRemoveSignedConfirmOpen(true);
  };

  const handleConfirmRemoveSigned = async () => {
    if (!termToRemoveSigned) return;
    try {
      setIsRemovingSigned(true);
      await api.delete(`/terms/${termToRemoveSigned.id}/signed-term`);
      toast.success('Anexo do termo assinado removido com sucesso!');
      queryClient.invalidateQueries({ queryKey: ['responsibilityTerms'] });
      setTermToRemoveSigned(null);
    } catch (error: any) {
      console.error(error);
      const msg = error.response?.data?.error || 'Erro ao remover anexo do termo assinado.';
      toast.error(msg);
      throw error;
    } finally {
      setIsRemovingSigned(false);
    }
  };

  // Ao clicar em Devolver, abre o ReturnAllocationModal usando a rota dedicada /terms/:id/return
  const handleOpenReturnModal = (term: any) => {
    const alloc = term.allocation ? {
      ...term.allocation,
      branch: term.allocation.branch || term.branch,
      termId: term.id,
      returnViaTermEndpoint: true,
      isTermOnly: false,
    } : {
      id: term.id,
      termId: term.id,
      item: { name: term.deviceName },
      recipient: term.recipientName,
      branch: term.branch,
      quantity: term.quantity || 1,
      returnedQuantity: term.status === 'RETURNED' ? (term.quantity || 1) : 0,
      isDefective: false,
      returnViaTermEndpoint: true,
      isTermOnly: true,
    };
    setAllocationToReturn(alloc);
  };

  const handleOpenEditModal = (term: any) => {
    setTermToEdit(term);
    setEditFormData({
      recipientName: term.recipientName || '',
      recipientCpf: term.recipientCpf || '',
      recipientRole: term.recipientRole || '',
      recipientSector: term.recipientSector || '',
      recipientEmail: term.recipientEmail || '',
      recipientPhone: term.recipientPhone || '',
      deviceName: term.deviceName || '',
      serialOrImei: term.serialOrImei || '',
      deviceValue: term.deviceValue || '',
      chipNumber: term.chipNumber || '',
      deviceEmail: term.deviceEmail || '',
      deliveryCondition: term.deliveryCondition || 'Bom estado',
      expectedReturnDate: term.expectedReturnDate ? new Date(term.expectedReturnDate).toISOString().split('T')[0] : '',
      notes: term.notes || '',
      branchId: term.branchId || '',
    });
    setEditModalOpen(true);
  };

  const editTermAction = useAsyncAction(async () => {
    if (!termToEdit) return;
    if (!editFormData.recipientName?.trim() || !editFormData.recipientCpf?.trim() || !editFormData.recipientEmail?.trim() || !editFormData.recipientPhone?.trim() || !editFormData.deviceName?.trim() || !editFormData.serialOrImei?.trim()) {
      toast.error('Preencha os campos obrigatórios: Nome, CPF, E-mail, Telefone, Dispositivo e Serial/IMEI.');
      return;
    }
    if (!editFormData.branchId) {
      toast.error('Selecione a filial!');
      return;
    }
    if (!isValidCpf(editFormData.recipientCpf)) {
      toast.error('CPF do colaborador inválido!');
      return;
    }
    if (!isValidEmail(editFormData.recipientEmail)) {
      toast.error('E-mail do colaborador inválido!');
      return;
    }
    if (!isValidPhone(editFormData.recipientPhone)) {
      toast.error('Telefone do colaborador inválido!');
      return;
    }
    if (editFormData.chipNumber?.trim() && !isValidPhone(editFormData.chipNumber)) {
      toast.error('Número do chip / linha inválido!');
      return;
    }
    if (editFormData.deviceEmail?.trim() && !isValidEmail(editFormData.deviceEmail)) {
      toast.error('E-mail do aparelho inválido!');
      return;
    }

    try {
      setIsSubmittingEdit(true);
      await api.put(`/terms/${termToEdit.id}`, editFormData);
      toast.success('Termo atualizado com sucesso!');
      queryClient.invalidateQueries({ queryKey: ['responsibilityTerms'] });
      queryClient.invalidateQueries({ queryKey: ['inventoryAllocations'] });
      queryClient.invalidateQueries({ queryKey: ['inventoryItems'] });
      setEditModalOpen(false);
      setTermToEdit(null);
    } catch (error: any) {
      console.error(error);
      toast.error(error.response?.data?.error || 'Erro ao atualizar termo');
    } finally {
      setIsSubmittingEdit(false);
    }
  });

  const handleConfirmEdit = () => editTermAction.execute();

  const handleDeleteTerm = async () => {
    if (!termToDelete) return;
    try {
      await api.delete(`/terms/${termToDelete}`);
      toast.success('Termo excluído com sucesso');
      queryClient.invalidateQueries({ queryKey: ['responsibilityTerms'] });
      queryClient.invalidateQueries({ queryKey: ['inventoryAllocations'] });
      queryClient.invalidateQueries({ queryKey: ['inventoryItems'] });
    } catch (error: any) {
      console.error(error);
      toast.error(error.response?.data?.error || 'Erro ao excluir termo');
      throw error;
    }
  };

  const handleExportTerms = async (formatType: "pdf" | "excel", filters: FilterOptions) => {
    let target = [...terms];

    if (filters.search) {
      const termStr = filters.search.toLowerCase();
      target = target.filter(t =>
        (t.recipientName || "").toLowerCase().includes(termStr) ||
        (t.deviceName || "").toLowerCase().includes(termStr) ||
        (t.serialOrImei || "").toLowerCase().includes(termStr) ||
        (t.authCode || "").toLowerCase().includes(termStr)
      );
    }
    if (filters.branchId && filters.branchId !== "ALL") {
      target = target.filter(t => t.branchId === filters.branchId);
    }
    if (filters.status && filters.status !== "ALL") {
      target = target.filter(t => t.status === filters.status);
    }
    if (filters.signatureStatus && filters.signatureStatus !== "ALL") {
      if (filters.signatureStatus === "SIGNED") target = target.filter(t => Boolean(t.signedFileUrl));
      else if (filters.signatureStatus === "PENDING") target = target.filter(t => !t.signedFileUrl);
    }
    if (filters.typeOrCategory && filters.typeOrCategory !== "ALL") {
      target = target.filter(t => (t.category || "").toLowerCase() === filters.typeOrCategory?.toLowerCase());
    }

    const summaryParts: string[] = [];
    if (filters.branchId && filters.branchId !== "ALL") {
      const b = branchList.find((br: any) => br.id === filters.branchId);
      summaryParts.push(`Filial: ${b?.name || filters.branchId}`);
    }
    if (filters.status && filters.status !== "ALL") {
      summaryParts.push(`Situação: ${filters.status === "ACTIVE" ? "Em Posse" : "Devolvidos"}`);
    }
    if (filters.signatureStatus && filters.signatureStatus !== "ALL") {
      summaryParts.push(`Assinatura: ${filters.signatureStatus === "SIGNED" ? "Assinado" : "Pendente"}`);
    }
    if (filters.typeOrCategory && filters.typeOrCategory !== "ALL") {
      summaryParts.push(`Categoria: ${filters.typeOrCategory}`);
    }
    if (filters.search) {
      summaryParts.push(`Busca: "${filters.search}"`);
    }

    const { exportTermsReport } = await import('@/services/reportService');
    const result = await exportTermsReport({
      terms: target,
      filtersSummary: summaryParts.join(" | "),
      currentUser: user,
      format: formatType,
      preview: formatType === "pdf",
    });

    if (formatType === "pdf" && result) {
      setPreviewFile({
        url: result.blobUrl,
        fileName: result.filename,
        title: "Relatório de Termos de Responsabilidade",
        isBlob: true,
      });
    }
  };

  const formatCpf = (cpf?: string) => {
    if (!cpf) return '-';
    const c = cpf.replace(/\D/g, '');
    if (c.length === 11) return c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
    return cpf;
  };

  const getCategoryIcon = (cat?: string) => {
    switch (cat?.toUpperCase()) {
      case 'CELULAR':
      case 'TABLET':
        return <Smartphone className="w-4 h-4 text-sky-600 dark:text-sky-400" />;
      case 'NOTEBOOK':
      case 'PC':
        return <Laptop className="w-4 h-4 text-primary" />;
      case 'COLLECTOR':
      case 'COLETOR':
        return <ScanBarcode className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
      default:
        return <Box className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
    }
  };

  return (
    <div className="space-y-4">
      {/* Barra de Filtros e Busca */}
      <div className="flex flex-col gap-3 bg-card p-3 rounded-lg border">
        <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por colaborador, CPF, IMEI ou autenticação..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 text-xs sm:text-sm h-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button 
              variant="outline" 
              size="icon" 
              className="h-9 w-9 shrink-0"
              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
              title="Filtros avançados"
            >
              <Filter className="w-3.5 h-3.5" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-9 text-xs flex items-center gap-2 shrink-0"
              onClick={() => setIsExportModalOpen(true)}
            >
              <Download className="w-3.5 h-3.5 text-primary" />
              <span>Exportar</span>
            </Button>
          </div>
        </div>

        {/* Linha de Seletores de Filtro */}
        {showAdvancedFilters && (
          <div className="flex flex-wrap items-center gap-2 pt-1 animate-in slide-in-from-top-2">
            {/* Filtro Dispositivo */}
            <div className="flex-1 min-w-[150px]">
              <Select value={itemFilter} onValueChange={setItemFilter}>
                <SelectTrigger className="h-8 text-xs bg-background">
                  <SelectValue placeholder="Dispositivo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos os Dispositivos</SelectItem>
                  {inventoryItems.map((item: any) => (
                    <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Filtro Status */}
            <div className="flex-1 min-w-[130px]">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-8 text-xs bg-background">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos os Status</SelectItem>
                  <SelectItem value="ACTIVE">Ativo / Em Posse</SelectItem>
                  <SelectItem value="RETURNED">Devolvido</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Filtro Assinatura */}
            <div className="flex-1 min-w-[140px]">
              <Select value={signatureFilter} onValueChange={setSignatureFilter}>
                <SelectTrigger className="h-8 text-xs bg-background">
                  <SelectValue placeholder="Assinatura" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todas Assinaturas</SelectItem>
                  <SelectItem value="SIGNED">Assinado / Anexado</SelectItem>
                  <SelectItem value="PENDING">Pendente de Anexo</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Filtro Categoria */}
            <div className="flex-1 min-w-[140px]">
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="h-8 text-xs bg-background">
                  <SelectValue placeholder="Categoria" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todas Categorias</SelectItem>
                  {sortedCategories.map((cat: any) => (
                    <SelectItem key={cat.id} value={cat.name}>
                      {cat.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Filtro Filial */}
            <div className="flex-1 min-w-[140px]">
              <Select value={branchFilter} onValueChange={setBranchFilter}>
                <SelectTrigger className="h-8 text-xs bg-background">
                  <SelectValue placeholder="Filial" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todas as Filiais</SelectItem>
                  {sortedBranches.map((b: any) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}
      </div>

      {/* Tabela de Termos */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-[140px] text-xs font-semibold">Código</TableHead>
              <TableHead className="text-xs font-semibold">Colaborador</TableHead>
              <TableHead className="text-xs font-semibold">Dispositivo</TableHead>
              <TableHead className="text-xs font-semibold">Filial</TableHead>
              <TableHead className="text-center text-xs font-semibold">Quantidade</TableHead>
              <TableHead className="text-xs font-semibold">Entrega</TableHead>
              <TableHead className="text-xs font-semibold">Situação</TableHead>
              <TableHead className="text-xs font-semibold">Assinatura</TableHead>
              <TableHead className="text-right text-xs font-semibold pr-4">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center py-8 text-muted-foreground text-xs">
                  Carregando termos de responsabilidade...
                </TableCell>
              </TableRow>
            ) : filteredTerms.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center py-12 text-muted-foreground text-xs">
                  Nenhum termo de responsabilidade encontrado.
                </TableCell>
              </TableRow>
            ) : (
              paginatedTerms.map((term: any) => {
                const isActive = term.status === 'ACTIVE';
                const totalQty = term.quantity || term.allocation?.quantity || 1;
                const returnedQty = term.allocation?.returnedQuantity || (term.status === 'RETURNED' ? totalQty : 0);
                const pendingQty = Math.max(0, totalQty - returnedQty);

                return (
                  <TableRow
                    key={term.id}
                    className="hover:bg-muted/20 transition-colors cursor-pointer"
                    onClick={() => setSelectedTermDetails(term)}
                  >
                    <TableCell className="font-mono text-[11px] font-medium text-primary tracking-tight whitespace-nowrap">
                      {term.authCode || `TR-${term.termNumber}`}
                    </TableCell>

                    <TableCell><span className="font-medium text-xs text-foreground">{term.recipientName}</span></TableCell>

                    <TableCell>
                      <div className="flex items-center gap-2">
                        {getCategoryIcon(term.category)}
                        <div className="flex flex-col">
                          <span className="font-medium text-xs text-foreground">{term.deviceName}</span>
                          <span className="text-[11px] text-muted-foreground font-mono">
                            {term.serialOrImei || 'Sem Serial'}
                          </span>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="text-xs text-foreground whitespace-nowrap">
                      {term.branch?.name || term.allocation?.branch?.name || 'Não informado'}
                    </TableCell>

                    {/* Exibição da Quantidade */}
                    <TableCell className="text-center text-xs whitespace-nowrap font-medium">
                      <span className={pendingQty > 0 ? "font-bold text-blue-600 dark:text-blue-400" : "text-muted-foreground"}>
                        {pendingQty}/{totalQty} un
                      </span>
                    </TableCell>

                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      <div className="flex flex-col">
                        <span className="text-foreground">
                          {term.deliveryDate ? format(new Date(term.deliveryDate), 'dd/MM/yyyy', { locale: ptBR }) : '-'}
                        </span>
                        {!isActive && term.returnDate ? (
                          <span className="text-[11px] text-muted-foreground">
                            Dev: {format(new Date(term.returnDate), 'dd/MM/yyyy', { locale: ptBR })}
                          </span>
                        ) : null}
                      </div>
                    </TableCell>

                    {/* Status Posse */}
                    <TableCell>
                      {isActive ? (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 whitespace-nowrap">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          Em Posse
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-muted text-muted-foreground border border-border whitespace-nowrap">
                          <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/60" />
                          Devolvido
                        </span>
                      )}
                    </TableCell>

                    {/* Status Assinatura */}
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      {term.signedFileUrl ? (
                        <button
                          type="button"
                          onClick={() => handlePreviewSignedTerm(term)}
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 transition-colors whitespace-nowrap"
                          title={`Visualizar termo assinado (${term.signedFileName || 'PDF'})`}
                        >
                          <FileCheck className="w-3 h-3" />
                          Assinado
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 whitespace-nowrap">
                          <Clock className="w-3 h-3" />
                          Pendente
                        </span>
                      )}
                    </TableCell>

                    <TableCell className="text-right pr-4" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        {/* Visualizar Termo de Responsabilidade (PDF) */}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handlePreviewPdf(term)}
                          className="h-8 w-8 text-muted-foreground hover:text-primary"
                          title="Visualizar Termo de Responsabilidade (PDF)"
                        >
                          <FileText className="w-4 h-4" />
                        </Button>

                        {/* Anexar ou Substituir Termo Assinado */}
                        {canAttachSigned && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => handleOpenUploadModal(term)}
                            className="h-8 w-8 text-muted-foreground hover:text-primary"
                            title={term.signedFileUrl ? "Substituir Termo Assinado" : "Anexar Termo Assinado"}
                          >
                            <UploadCloud className="w-4 h-4" />
                          </Button>
                        )}

                        {/* Registrar Devolução */}
                        {isActive && canReturnTerm && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => handleOpenReturnModal(term)}
                            className="h-8 w-8 text-muted-foreground hover:text-primary"
                            title="Registrar Devolução"
                          >
                            <RotateCcw className="w-4 h-4" />
                          </Button>
                        )}

                        {/* Menu de Ações (...) */}
                        {(canEditTerm || canDeleteTerm) && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground">
                                <MoreHorizontal className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {canEditTerm && (
                                <DropdownMenuItem onClick={() => handleOpenEditModal(term)} className="cursor-pointer">
                                  <Edit className="w-4 h-4 mr-2" />
                                  Editar
                                </DropdownMenuItem>
                              )}
                              {canDeleteTerm && (
                                <DropdownMenuItem
                                  onClick={() => setTermToDelete(term.id)}
                                  className="cursor-pointer text-destructive focus:bg-destructive/10 focus:text-destructive"
                                >
                                  <Trash2 className="w-4 h-4 mr-2" />
                                  Excluir
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
        <DataTablePagination {...pagination} itemLabel="termos" />
      </div>

      {/* Modal de Devolução Unificado (Reutiliza ReturnAllocationModal) */}
      {allocationToReturn && (
        <ReturnAllocationModal
          isOpen={!!allocationToReturn}
          onClose={() => setAllocationToReturn(null)}
          allocation={allocationToReturn}
          onSuccess={() => {
            refetch();
            queryClient.invalidateQueries({ queryKey: ['responsibilityTerms'] });
            queryClient.invalidateQueries({ queryKey: ['inventoryAllocations'] });
            queryClient.invalidateQueries({ queryKey: ['inventoryItems'] });
          }}
        />
      )}

      {/* Modal de Exportação de Termos */}
      <ExportReportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        module="terms"
        title="Exportar Termos de Responsabilidade"
        branches={branchList}
        categories={categoryList}
        initialFilters={{
          branchId: branchFilter,
          status: statusFilter,
          typeOrCategory: categoryFilter,
          signatureStatus: signatureFilter,
          search: search,
        }}
        onExport={handleExportTerms}
        filteredCount={filteredTerms.length}
      />

      {/* Modal de Edição de Termo */}
      <Dialog
        open={editModalOpen}
        onOpenChange={(open) => {
          if ((isSubmittingEdit || editTermAction.isLoading) && !open) return;
          setEditModalOpen(open);
        }}
      >
        <DialogContent className="max-w-lg rounded-xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <Edit className="w-4 h-4 text-primary" />
              Editar Termo de Responsabilidade
            </DialogTitle>
          </DialogHeader>

          {termToEdit && (
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs">Nome do Colaborador <span className="text-destructive ml-0.5">*</span></Label>
                  <Input
                    value={editFormData.recipientName}
                    onChange={(e) => setEditFormData({ ...editFormData, recipientName: e.target.value })}
                    className="h-9 text-xs rounded-xl"
                    placeholder="Nome completo..."
                    required
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">CPF <span className="text-destructive ml-0.5">*</span></Label>
                  <Input
                    mask="cpf"
                    value={editFormData.recipientCpf}
                    onChange={(e) => setEditFormData({ ...editFormData, recipientCpf: e.target.value })}
                    className="h-9 text-xs rounded-xl"
                    placeholder="000.000.000-00"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Cargo / Função</Label>
                  <Input
                    value={editFormData.recipientRole}
                    onChange={(e) => setEditFormData({ ...editFormData, recipientRole: e.target.value })}
                    className="h-9 text-xs rounded-xl"
                    placeholder="Ex: Motorista, Supervisor..."
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Setor / Departamento</Label>
                  <Input
                    value={editFormData.recipientSector}
                    onChange={(e) => setEditFormData({ ...editFormData, recipientSector: e.target.value })}
                    className="h-9 text-xs rounded-xl"
                    placeholder="Ex: Logística, Vendas..."
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Filial <span className="text-destructive ml-0.5">*</span></Label>
                  <Select
                    value={editFormData.branchId}
                    onValueChange={(val) => setEditFormData({ ...editFormData, branchId: val })}
                  >
                    <SelectTrigger className="h-9 text-xs rounded-xl">
                      <SelectValue placeholder="Selecione uma filial..." />
                    </SelectTrigger>
                    <SelectContent>
                      {sortedBranches.map((b: any) => (
                        <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Telefone / Contato <span className="text-destructive ml-0.5">*</span></Label>
                  <Input
                    mask="phone"
                    value={editFormData.recipientPhone}
                    onChange={(e) => setEditFormData({ ...editFormData, recipientPhone: e.target.value })}
                    className="h-9 text-xs rounded-xl"
                    placeholder="(86) 99999-9999"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">E-mail do Colaborador <span className="text-destructive ml-0.5">*</span></Label>
                  <Input
                    type="email"
                    value={editFormData.recipientEmail}
                    onChange={(e) => setEditFormData({ ...editFormData, recipientEmail: e.target.value })}
                    className="h-9 text-xs rounded-xl"
                    placeholder="colaborador@serrana.agr.br"
                    required
                  />
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs">Identificação do Equipamento <span className="text-destructive ml-0.5">*</span></Label>
                  <Input
                    value={editFormData.deviceName}
                    onChange={(e) => setEditFormData({ ...editFormData, deviceName: e.target.value })}
                    className="h-9 text-xs rounded-xl"
                    placeholder="Ex: Smartphone Samsung Galaxy A15..."
                    required
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Nº de Série / IMEI <span className="text-destructive ml-0.5">*</span></Label>
                  <Input
                    value={editFormData.serialOrImei}
                    onChange={(e) => setEditFormData({ ...editFormData, serialOrImei: e.target.value })}
                    className="h-9 text-xs rounded-xl"
                    placeholder="IMEI ou serial..."
                    required
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Valor do Equipamento (R$)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={editFormData.deviceValue}
                    onChange={(e) => setEditFormData({ ...editFormData, deviceValue: e.target.value })}
                    className="h-9 text-xs rounded-xl"
                    placeholder="Ex: 1200.00"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Linha / Chip Vinculado</Label>
                  <Input
                    mask="phone"
                    value={editFormData.chipNumber}
                    onChange={(e) => setEditFormData({ ...editFormData, chipNumber: e.target.value })}
                    className="h-9 text-xs rounded-xl"
                    placeholder="(86) 99999-9999"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">E-mail do Aparelho</Label>
                  <Input
                    type="email"
                    value={editFormData.deviceEmail}
                    onChange={(e) => setEditFormData({ ...editFormData, deviceEmail: e.target.value })}
                    className="h-9 text-xs rounded-xl"
                    placeholder="aparelho@serrana.agr.br"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Condição de Entrega</Label>
                  <Select
                    value={editFormData.deliveryCondition}
                    onValueChange={(val) => setEditFormData({ ...editFormData, deliveryCondition: val })}
                  >
                    <SelectTrigger className="h-9 text-xs rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Novo / Lacrado">Novo / Lacrado</SelectItem>
                      <SelectItem value="Excelente estado">Excelente estado</SelectItem>
                      <SelectItem value="Bom estado">Bom estado</SelectItem>
                      <SelectItem value="Com avaria leve">Com avaria leve</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Previsão de Devolução</Label>
                  <Input
                    type="date"
                    value={editFormData.expectedReturnDate}
                    onChange={(e) => setEditFormData({ ...editFormData, expectedReturnDate: e.target.value })}
                    className="h-9 text-xs rounded-xl"
                  />
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs">Observações</Label>
                  <Textarea
                    value={editFormData.notes}
                    onChange={(e) => setEditFormData({ ...editFormData, notes: e.target.value })}
                    className="text-xs rounded-xl resize-none"
                    rows={2}
                    placeholder="Observações complementares..."
                  />
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2.5 pt-4 border-t mt-2 flex flex-row justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSubmittingEdit || editTermAction.isLoading}
              onClick={() => setEditModalOpen(false)}
              className="rounded-xl"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              loading={isSubmittingEdit || editTermAction.isLoading}
              loadingText="Salvando..."
              onClick={handleConfirmEdit}
              className="rounded-xl"
            >
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Anexo do Termo Assinado */}
      <Dialog open={uploadModalOpen} onOpenChange={setUploadModalOpen}>
        <DialogContent className="max-w-md rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <FileCheck className="w-4 h-4 text-emerald-600" />
              Anexar Termo Assinado
            </DialogTitle>
          </DialogHeader>

          {termToUpload && (
            <form onSubmit={handleUploadSignedTerm} className="space-y-4 py-2">
              <div className="p-3 bg-muted/40 rounded-xl border border-border/60 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-muted-foreground">Autenticação:</span>
                  <span className="font-mono font-bold text-primary">{termToUpload.authCode || `TR-${termToUpload.termNumber}`}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-muted-foreground">Colaborador:</span>
                  <span className="font-medium text-foreground">{termToUpload.recipientName}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-muted-foreground">Dispositivo:</span>
                  <span className="font-medium text-foreground">{termToUpload.deviceName}</span>
                </div>
                {termToUpload.signedFileName && (
                  <div className="pt-2 mt-1 border-t border-border/60 flex items-center justify-between gap-2">
                    <span className="font-semibold text-muted-foreground shrink-0">Arquivo atual:</span>
                    <button
                      type="button"
                      onClick={() => handleDownloadSignedTerm(termToUpload)}
                      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-medium text-[11px] truncate max-w-[240px] hover:bg-emerald-500/20 transition-colors"
                      title={`Baixar ${termToUpload.signedFileName}`}
                    >
                      <FileCheck className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{termToUpload.signedFileName}</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Documento Assinado <span className="text-destructive ml-0.5">*</span></Label>
                <div
                  className={`border-2 border-dashed rounded-xl p-5 text-center transition-colors cursor-pointer ${
                    selectedFile
                      ? 'border-emerald-500/60 bg-emerald-50/20 dark:bg-emerald-950/20'
                      : 'border-muted-foreground/30 hover:border-primary/50 hover:bg-muted/30'
                  }`}
                  onClick={() => document.getElementById('signed-file-input')?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                      const file = e.dataTransfer.files[0];
                      const validMime = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type.toLowerCase());
                      const validExt = /\.(pdf|jpe?g|png|webp)$/i.test(file.name);
                      if (!validMime || !validExt) {
                        toast.error('Formato não suportado. Envie PDF ou Imagem (JPG, PNG, WEBP).');
                        return;
                      }
                      setSelectedFile(file);
                    }
                  }}
                >
                  <input
                    id="signed-file-input"
                    type="file"
                    className="hidden"
                    accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        setSelectedFile(e.target.files[0]);
                      }
                    }}
                  />
                  {selectedFile ? (
                    <div className="flex items-center justify-between gap-3 text-left">
                      <div className="flex items-center gap-3 overflow-hidden">
                        <div className="w-10 h-10 rounded-lg bg-emerald-100 dark:bg-emerald-950 flex items-center justify-center shrink-0">
                          <FileCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                        </div>
                        <div className="overflow-hidden">
                          <p className="text-xs font-medium truncate text-foreground">{selectedFile.name}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                          </p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedFile(null);
                        }}
                        className="h-7 w-7 text-muted-foreground hover:text-destructive shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-1.5 py-2">
                      <UploadCloud className="w-8 h-8 text-muted-foreground" />
                      <div className="text-xs font-medium text-foreground">
                        Clique para escolher ou arraste o arquivo aqui
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Observações</Label>
                <Textarea
                  value={uploadNotes}
                  onChange={(e) => setUploadNotes(e.target.value)}
                  placeholder="Ex: Assinado fisicamente na recepção da filial Caxias..."
                  rows={2}
                  className="text-xs resize-none"
                />
              </div>

              <DialogFooter className="pt-4 border-t mt-2 flex flex-row justify-end gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setUploadModalOpen(false)}
                  disabled={isUploadingSigned}
                  className="text-xs"
                >
                  Cancelar
                </Button>
                {termToUpload.signedFileUrl && canAttachSigned && (
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => {
                      setUploadModalOpen(false);
                      handleOpenRemoveSignedModal(termToUpload);
                    }}
                    disabled={isUploadingSigned}
                    className="text-xs gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remover
                  </Button>
                )}
                <Button
                  type="submit"
                  size="sm"
                  disabled={!selectedFile || isUploadingSigned}
                  className="text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  {isUploadingSigned ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Enviando...
                    </>
                  ) : (
                    <>
                      <FileCheck className="w-3.5 h-3.5" />
                      Salvar
                    </>
                  )}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Confirmação de Remoção de Termo Assinado */}
      <ConfirmDialog
        open={removeSignedConfirmOpen}
        onOpenChange={(open) => {
          setRemoveSignedConfirmOpen(open);
          if (!open) setTermToRemoveSigned(null);
        }}
        title="Remover Termo Assinado"
        description="Tem certeza que deseja remover o anexo assinado deste termo? O documento será excluído permanentemente do servidor."
        confirmText="Sim, Remover"
        loadingText="Removendo..."
        cancelText="Cancelar"
        variant="destructive"
        isLoading={isRemovingSigned}
        onConfirm={handleConfirmRemoveSigned}
      />

      {/* Modal de Detalhes do Termo */}
      {selectedTermDetails && (
        <DetailsModal
          isOpen={!!selectedTermDetails}
          onClose={() => setSelectedTermDetails(null)}
          title={selectedTermDetails.deviceName}
          description={selectedTermDetails.authCode || `TR-${selectedTermDetails.termNumber}`}
          details={[
            { label: "Colaborador", value: selectedTermDetails.recipientName },
            { label: "CPF", value: formatCpf(selectedTermDetails.recipientCpf) },
            { label: "Cargo / Setor", value: [selectedTermDetails.recipientRole, selectedTermDetails.recipientSector].filter(Boolean).join(" • ") || "-" },
            { label: "Contato", value: [selectedTermDetails.recipientPhone, selectedTermDetails.recipientEmail].filter(Boolean).join(" • ") || "-" },
            { label: "Quantidade", value: (() => {
              const tQty = selectedTermDetails.quantity || selectedTermDetails.allocation?.quantity || 1;
              const rQty = selectedTermDetails.allocation?.returnedQuantity || (selectedTermDetails.status === 'RETURNED' ? tQty : 0);
              const pQty = Math.max(0, tQty - rQty);
              return `${pQty}/${tQty} un`;
            })() },
            { label: "Serial / IMEI", value: selectedTermDetails.serialOrImei || "-" },
            { label: "Filial", value: selectedTermDetails.branch?.name || selectedTermDetails.allocation?.branch?.name || "Não informado" },
            { label: "Condição de Entrega", value: selectedTermDetails.deliveryCondition || "-" },
            { label: "Valor Estimado", value: selectedTermDetails.deviceValue ? Number(selectedTermDetails.deviceValue).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : "-" },
            { label: "Data de Entrega", value: selectedTermDetails.deliveryDate ? format(new Date(selectedTermDetails.deliveryDate), "dd/MM/yyyy", { locale: ptBR }) : "-" },
            { label: "Situação", value: selectedTermDetails.status === 'ACTIVE' ? "Em Posse" : `Devolvido (${selectedTermDetails.returnCondition || '-'})` },
            { label: "Observações", value: selectedTermDetails.notes || "-" },
            ...(selectedTermDetails.signedFileUrl ? [{
              label: "Termo Assinado",
              value: (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handlePreviewSignedTerm(selectedTermDetails)}
                  className="h-7 text-xs gap-1.5"
                >
                  <FileCheck className="w-3.5 h-3.5 text-emerald-600" />
                  Visualizar Termo Assinado
                </Button>
              )
            }] : []),
          ]}
        />
      )}

      {/* Visualizador Integrado de Documentos e Termos (PDF / Imagem) */}
      <FilePreviewModal
        isOpen={!!previewFile}
        onClose={() => setPreviewFile(null)}
        url={previewFile?.url || null}
        fileName={previewFile?.fileName}
        title={previewFile?.title}
        isBlobCreated={previewFile?.isBlob}
      />

      {/* Diálogo de Confirmação de Exclusão */}
      <ConfirmDialog
        open={!!termToDelete}
        onOpenChange={(open) => !open && setTermToDelete(null)}
        onConfirm={handleDeleteTerm}
        loadingText="Excluindo..."
        title="Excluir Termo de Responsabilidade"
        description="Tem certeza que deseja excluir permanentemente este termo de responsabilidade? O registro não poderá ser recuperado."
      />
    </div>
  );
}
