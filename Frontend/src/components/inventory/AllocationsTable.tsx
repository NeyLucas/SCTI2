import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ReturnAllocationModal } from './ReturnAllocationModal';
import { ExportReportModal, FilterOptions } from '@/components/reports/ExportReportModal';
import { exportAllocationsReport } from '@/services/reportService';
import { useAuth } from '@/store/useAuth';
import { 
  Search, 
  RotateCcw, 
  CheckCircle2, 
  Clock, 
  User, 
  Package, 
  Building2, 
  Loader2, 
  Calendar,
  FileText,
  Download,
  Filter,
  Info,
  Edit,
  Eye,
  EyeOff,
  Smartphone,
  Laptop,
  ScanBarcode,
  Box,
  Key
} from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { usePermissions } from '@/hooks/usePermissions';
import { toast } from 'sonner';
import { generateResponsibilityTermPdf } from '@/services/reportService';
import { cn } from '@/lib/utils';
import { isValidEmail, isValidPhone, maskCurrency } from '@/lib/masks';
import { DataTablePagination, usePagination } from '@/components/common/DataTablePagination';
import { FilePreviewModal } from '@/components/common/FilePreviewModal';

interface AllocationsTableProps {
  initialItemId?: string;
}

export function AllocationsTable({ initialItemId }: AllocationsTableProps) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { canEdit } = usePermissions("inventory");

  // Filtros
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("IN_USE");
  const [branchFilter, setBranchFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [itemFilter, setItemFilter] = useState(initialItemId || "ALL");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Modais
  const [selectedAllocationForReturn, setSelectedAllocationForReturn] = useState<any>(null);
  const [selectedAllocationForDetails, setSelectedAllocationForDetails] = useState<any>(null);
  const [isEditingAllocation, setIsEditingAllocation] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [showPasswordInDetails, setShowPasswordInDetails] = useState(false);
  const [showEditPassword, setShowEditPassword] = useState(false);

  // Estados do formulário de edição de alocação
  const [editFormData, setEditFormData] = useState({
    recipient: '',
    branchId: '',
    notes: '',
    allocationType: 'OUTROS' as 'CELULAR_TABLET' | 'NOTEBOOK_DESKTOP' | 'COLETOR' | 'OUTROS',
    rca: '',
    phoneNumber: '',
    deviceEmail: '',
    devicePassword: '',
    remoteUser: '',
    serialOrImei: '',
  });
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Modal de visualização integrada de PDFs e Imagens
  const [previewFile, setPreviewFile] = useState<{
    url: string;
    fileName: string;
    title: string;
    isBlob?: boolean;
    fileSize?: string;
  } | null>(null);

  // Busca filiais
  const { data: branches = [] } = useQuery({
    queryKey: ['branches'],
    queryFn: async () => {
      const res = await api.get('/branches');
      return res.data;
    }
  });

  // Busca itens de inventário para o filtro
  const { data: inventoryItems = [] } = useQuery({
    queryKey: ['inventoryItems'],
    queryFn: async () => {
      const res = await api.get('/inventory/items');
      return res.data;
    }
  });

  // Busca categorias de inventário para o filtro
  const { data: categories = [] } = useQuery({
    queryKey: ['inventoryCategories'],
    queryFn: async () => {
      const res = await api.get('/inventory/categories');
      return res.data;
    }
  });

  // Busca alocações com filtros
  const { data: allocations = [], isLoading, refetch } = useQuery({
    queryKey: ['inventoryAllocations', statusFilter, branchFilter, itemFilter, search],
    queryFn: async () => {
      const params: any = {};
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (branchFilter !== 'ALL') params.branchId = branchFilter;
      if (itemFilter !== 'ALL') params.itemId = itemFilter;
      if (search.trim()) params.search = search.trim();

      const res = await api.get('/inventory/allocations', { params });
      return res.data;
    }
  });

  // Filtra alocações em tela (categoria)
  const filteredAllocations = allocations.filter((alloc: any) => {
    if (categoryFilter !== 'ALL') {
      const catId = alloc.item?.category?.id || alloc.item?.categoryId;
      if (catId !== categoryFilter) return false;
    }
    return true;
  });

  const { paginatedItems: paginatedAllocations, ...pagination } = usePagination(filteredAllocations, 10);

  const handlePreviewTermPdf = async (term: any, allocFallback?: any) => {
    try {
      toast.loading('Carregando pré-visualização...', { id: 'alloc-term-pdf' });
      const termPayload = {
        ...term,
        branch: term?.branch || allocFallback?.branch,
        allocation: term?.allocation || allocFallback,
        quantity: term?.quantity || allocFallback?.quantity,
      };
      const result = await generateResponsibilityTermPdf(termPayload, { preview: true });
      toast.dismiss('alloc-term-pdf');
      if (result) {
        setPreviewFile({
          url: result.blobUrl,
          fileName: result.filename,
          title: `Termo de Responsabilidade · ${termPayload.recipientName || allocFallback?.recipient || 'Colaborador'}`,
          isBlob: true,
        });
      }
    } catch (err) {
      console.error(err);
      toast.error('Erro ao gerar visualização do termo', { id: 'alloc-term-pdf' });
    }
  };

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

  const openDetailsModal = (alloc: any) => {
    setSelectedAllocationForDetails(alloc);
    setIsEditingAllocation(false);
    setShowPasswordInDetails(false);
    setShowEditPassword(false);
    setEditFormData({
      recipient: alloc.recipient || '',
      branchId: alloc.branchId || '',
      notes: alloc.notes || '',
      allocationType: alloc.allocationType || 'OUTROS',
      rca: alloc.rca || '',
      phoneNumber: alloc.phoneNumber || '',
      deviceEmail: alloc.deviceEmail || '',
      devicePassword: alloc.devicePassword || '',
      remoteUser: alloc.remoteUser || '',
      serialOrImei: alloc.term?.serialOrImei || '',
    });
  };

  const handleSaveAllocationEdit = async () => {
    if (!selectedAllocationForDetails) return;
    if (!editFormData.recipient.trim()) {
      toast.error("O destinatário é obrigatório!");
      return;
    }
    if (!editFormData.branchId || editFormData.branchId === 'none') {
      toast.error("A filial é obrigatória!");
      return;
    }
    if (editFormData.allocationType === 'CELULAR_TABLET' && editFormData.phoneNumber.trim() && !isValidPhone(editFormData.phoneNumber)) {
      toast.error("O telefone/chip informado é inválido!");
      return;
    }
    if ((editFormData.allocationType === 'CELULAR_TABLET' || editFormData.allocationType === 'COLETOR') && editFormData.deviceEmail.trim() && !isValidEmail(editFormData.deviceEmail)) {
      toast.error("O e-mail informado é inválido!");
      return;
    }

    try {
      setIsSavingEdit(true);
      const res = await api.put(`/inventory/allocations/${selectedAllocationForDetails.id}`, {
        recipient: editFormData.recipient.trim(),
        branchId: editFormData.branchId,
        notes: editFormData.notes.trim() || null,
        allocationType: editFormData.allocationType,
        rca: editFormData.allocationType === 'CELULAR_TABLET' ? editFormData.rca.trim() || null : null,
        phoneNumber: editFormData.allocationType === 'CELULAR_TABLET' ? editFormData.phoneNumber.trim() || null : null,
        deviceEmail: (editFormData.allocationType === 'CELULAR_TABLET' || editFormData.allocationType === 'COLETOR') ? editFormData.deviceEmail.trim() || null : null,
        devicePassword: (editFormData.allocationType === 'CELULAR_TABLET' || editFormData.allocationType === 'COLETOR') ? editFormData.devicePassword.trim() || null : null,
        remoteUser: editFormData.allocationType === 'COLETOR' ? editFormData.remoteUser.trim() || null : null,
        serialOrImei: editFormData.serialOrImei ? editFormData.serialOrImei.trim() : null,
      });

      toast.success("Alocação atualizada com sucesso!");
      queryClient.invalidateQueries({ queryKey: ['inventoryAllocations'] });
      queryClient.invalidateQueries({ queryKey: ['responsibilityTerms'] });
      setSelectedAllocationForDetails(res.data);
      setIsEditingAllocation(false);
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.error || "Erro ao atualizar alocação.");
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleExportAllocations = async (formatType: "pdf" | "excel", filters: FilterOptions) => {
    let target = [...allocations];

    if (filters.search) {
      const term = filters.search.toLowerCase();
      target = target.filter(a =>
        (a.recipient || "").toLowerCase().includes(term) ||
        (a.item?.name || "").toLowerCase().includes(term) ||
        (a.notes || "").toLowerCase().includes(term)
      );
    }
    if (filters.branchId && filters.branchId !== "ALL") {
      target = target.filter(a => a.branchId === filters.branchId);
    }
    if (filters.status && filters.status !== "ALL") {
      if (filters.status === "IN_USE") target = target.filter(a => a.status !== "RETURNED");
      else if (filters.status === "RETURNED") target = target.filter(a => a.status === "RETURNED");
    }
    if (filters.typeOrCategory && filters.typeOrCategory !== "ALL") {
      target = target.filter(a => (a.item?.category?.id === filters.typeOrCategory || a.item?.categoryId === filters.typeOrCategory));
    }

    const summaryParts: string[] = [];
    if (filters.branchId && filters.branchId !== "ALL") {
      const b = branches.find((br: any) => br.id === filters.branchId);
      summaryParts.push(`Filial: ${b?.name || filters.branchId}`);
    }
    if (filters.status && filters.status !== "ALL") {
      summaryParts.push(`Situação: ${filters.status === "IN_USE" ? "Em Uso / Aberto" : "Devolvidos"}`);
    }
    if (filters.typeOrCategory && filters.typeOrCategory !== "ALL") {
      const c = categories.find((cat: any) => cat.id === filters.typeOrCategory);
      summaryParts.push(`Categoria: ${c?.name || filters.typeOrCategory}`);
    }
    if (filters.search) {
      summaryParts.push(`Busca: "${filters.search}"`);
    }

    await exportAllocationsReport({
      allocations: target,
      filtersSummary: summaryParts.join(" | "),
      currentUser: user,
      format: formatType,
    });
  };

  const getAllocationTypeLabel = (typeStr?: string) => {
    switch (typeStr) {
      case 'CELULAR_TABLET':
        return { label: 'Celular / Tablet', icon: Smartphone, color: 'text-sky-600 bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800' };
      case 'NOTEBOOK_DESKTOP':
        return { label: 'Notebook / PC', icon: Laptop, color: 'text-primary bg-primary/10 border-primary/20' };
      case 'COLETOR':
        return { label: 'Coletor', icon: ScanBarcode, color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800' };
      default:
        return { label: 'Outros', icon: Box, color: 'text-muted-foreground bg-muted border-border' };
    }
  };

  return (
    <div className="space-y-4">
      {/* Barra de Filtros e Busca */}
      <div className="flex flex-col gap-3 bg-card p-3 rounded-lg border">
        <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
            <Input
              placeholder="Buscar por colaborador, item ou observação..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-9 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              className="h-9 text-xs flex items-center gap-2 shrink-0"
              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
            >
              <Filter className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Filtros Avançados</span>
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
            {/* Filtro Dispositivo / Item */}
            <div className="flex-1 min-w-[160px]">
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

            {/* Filtro Categoria */}
            <div className="flex-1 min-w-[150px]">
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="h-8 text-xs bg-background">
                  <SelectValue placeholder="Categoria" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todas as Categorias</SelectItem>
                  {categories.map((c: any) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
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
                  {branches.map((b: any) => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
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
                  <SelectItem value="IN_USE">Em Uso</SelectItem>
                  <SelectItem value="RETURNED">Devolvidos</SelectItem>
                  <SelectItem value="ALL">Todos os Registros</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        )}
      </div>

      {/* Tabela de Alocações */}
      <div className="border rounded-lg bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30">
              <TableHead>Item do Inventário</TableHead>
              <TableHead>Destinatário</TableHead>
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
            ) : filteredAllocations.length === 0 ? (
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
              paginatedAllocations.map((alloc: any) => {
                const pendingQty = Math.max(0, alloc.quantity - alloc.returnedQuantity);
                const isFullyReturned = alloc.status === 'RETURNED' || pendingQty === 0;
                const typeInfo = getAllocationTypeLabel(alloc.allocationType);
                const TypeIcon = typeInfo.icon;

                return (
                  <TableRow 
                    key={alloc.id} 
                    className="hover:bg-muted/40 transition-colors cursor-pointer"
                    onClick={() => openDetailsModal(alloc)}
                  >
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
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className={cn("inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-medium border", typeInfo.color)}>
                            <TypeIcon className="w-3 h-3" />
                            {typeInfo.label}
                          </span>
                          {alloc.item?.category && (
                            <span className="text-xs text-muted-foreground">
                              • {alloc.item.category.name}
                            </span>
                          )}
                        </div>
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
                        <span className="text-muted-foreground/60 italic">Não informado</span>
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
                              / {alloc.quantity} un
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
                        <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/20">
                          <Clock className="w-3 h-3 mr-1" /> Parcial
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

                    <TableCell className="text-right pr-4" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        {alloc.term && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => handlePreviewTermPdf({ ...alloc.term, branch: alloc.term.branch || alloc.branch, allocation: alloc }, alloc)}
                            className="h-8 w-8 text-muted-foreground hover:text-primary"
                            title="Visualizar Termo de Responsabilidade (PDF)"
                          >
                            <FileText className="w-4 h-4" />
                          </Button>
                        )}
                        {!isFullyReturned && canEdit && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => setSelectedAllocationForReturn(alloc)}
                            className="h-8 w-8 text-muted-foreground hover:text-primary"
                            title="Registrar Devolução"
                          >
                            <RotateCcw className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
        <DataTablePagination {...pagination} itemLabel="saídas" />
      </div>

      {/* Modal de Detalhes / Edição de Alocação */}
      {selectedAllocationForDetails && (
        <Dialog 
          open={!!selectedAllocationForDetails} 
          onOpenChange={(open) => {
            if (!open) {
              setSelectedAllocationForDetails(null);
              setIsEditingAllocation(false);
            }
          }}
        >
          <DialogContent className="sm:max-w-[520px] max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <div className="flex items-center justify-between pr-4">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-primary/10 text-primary">
                    <Package className="w-5 h-5" />
                  </div>
                  <div>
                    <DialogTitle className="text-base font-bold">
                      {isEditingAllocation ? "Editar Alocação" : "Detalhes da Alocação"}
                    </DialogTitle>
                    <DialogDescription className="text-xs text-muted-foreground">
                      {selectedAllocationForDetails.item?.name}
                    </DialogDescription>
                  </div>
                </div>
                {!isEditingAllocation && (
                  <Badge className={cn("text-xs", getAllocationTypeLabel(selectedAllocationForDetails.allocationType).color)}>
                    {getAllocationTypeLabel(selectedAllocationForDetails.allocationType).label}
                  </Badge>
                )}
              </div>
            </DialogHeader>

            {!isEditingAllocation ? (
              /* MODO VISUALIZAÇÃO DE DETALHES */
              <div className="space-y-4 py-2 text-xs">
                {/* Badge de Termo Vinculado */}
                {selectedAllocationForDetails.term && (
                  <div className="p-3 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-primary" />
                      <div>
                        <span className="font-semibold text-primary block">
                          Termo de Responsabilidade Vinculado
                        </span>
                        <span className="text-[11px] font-mono text-muted-foreground">
                          {selectedAllocationForDetails.term.authCode || `TR-${selectedAllocationForDetails.term.termNumber}`}
                        </span>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handlePreviewTermPdf({
                        ...selectedAllocationForDetails.term,
                        branch: selectedAllocationForDetails.term.branch || selectedAllocationForDetails.branch,
                        allocation: selectedAllocationForDetails
                      }, selectedAllocationForDetails)}
                      className="h-8 text-xs gap-1.5 border-primary/40 text-primary hover:bg-primary/10"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Visualizar Termo
                    </Button>
                  </div>
                )}

                {/* Grid de Informações Básicas */}
                <div className="p-3 bg-muted/40 rounded-lg border space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Destinatário:</span>
                    <span className="font-semibold text-foreground">{selectedAllocationForDetails.recipient}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Filial:</span>
                    <span className="font-medium text-foreground">{selectedAllocationForDetails.branch?.name || "Não informado"}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Data da Saída:</span>
                    <span className="font-medium text-foreground">{formatDateTime(selectedAllocationForDetails.checkoutDate)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Quantidade Alocada:</span>
                    <span className="font-bold text-foreground">{selectedAllocationForDetails.quantity} un</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Devolvidos:</span>
                    <span className="font-medium text-emerald-600 dark:text-emerald-400">
                      {selectedAllocationForDetails.returnedQuantity || 0} un
                    </span>
                  </div>
                  <div className="flex justify-between items-center pt-1 border-t border-border/50">
                    <span className="text-muted-foreground font-semibold">Saldo em Uso:</span>
                    <span className="font-bold text-blue-600 dark:text-blue-400">
                      {Math.max(0, selectedAllocationForDetails.quantity - (selectedAllocationForDetails.returnedQuantity || 0))} un
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Status da Alocação:</span>
                    <Badge variant="outline" className="text-[11px]">
                      {selectedAllocationForDetails.status === 'RETURNED' ? 'Devolvido' : selectedAllocationForDetails.returnedQuantity > 0 ? 'Parcialmente Devolvido' : 'Em Uso'}
                    </Badge>
                  </div>
                </div>

                {/* Campos do Dispositivo Celular / Tablet */}
                {selectedAllocationForDetails.allocationType === 'CELULAR_TABLET' && (
                  <div className="p-3 bg-muted/40 rounded-lg border space-y-2">
                    <span className="font-semibold text-foreground flex items-center gap-1.5 text-xs">
                      <Smartphone className="w-3.5 h-3.5 text-sky-600" />
                      Dados do Celular / Tablet
                    </span>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div>
                        <span className="text-muted-foreground block text-[11px]">RCA:</span>
                        <span className="font-medium">{selectedAllocationForDetails.rca || "-"}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[11px]">Linha / Chip:</span>
                        <span className="font-medium">{selectedAllocationForDetails.phoneNumber || "-"}</span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-muted-foreground block text-[11px]">E-mail do Aparelho:</span>
                        <span className="font-medium">{selectedAllocationForDetails.deviceEmail || "-"}</span>
                      </div>
                      {selectedAllocationForDetails.term?.serialOrImei && (
                        <div className="col-span-2">
                          <span className="text-muted-foreground block text-[11px]">Nº de Série / IMEI:</span>
                          <span className="font-mono text-xs font-medium">{selectedAllocationForDetails.term.serialOrImei}</span>
                        </div>
                      )}
                      {selectedAllocationForDetails.devicePassword && (
                        <div className="col-span-2 flex items-center justify-between bg-background p-2 rounded border">
                          <div>
                            <span className="text-muted-foreground block text-[10px]">Senha do E-mail:</span>
                            <span className="font-mono text-xs">
                              {showPasswordInDetails ? selectedAllocationForDetails.devicePassword : "••••••••••••"}
                            </span>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => setShowPasswordInDetails(!showPasswordInDetails)}
                            className="h-7 w-7 text-muted-foreground hover:text-foreground"
                          >
                            {showPasswordInDetails ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Campos do Dispositivo Coletor */}
                {selectedAllocationForDetails.allocationType === 'COLETOR' && (
                  <div className="p-3 bg-muted/40 rounded-lg border space-y-2">
                    <span className="font-semibold text-foreground flex items-center gap-1.5 text-xs">
                      <ScanBarcode className="w-3.5 h-3.5 text-amber-600" />
                      Dados do Coletor
                    </span>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div className="col-span-2">
                        <span className="text-muted-foreground block text-[11px]">Usuário Remoto:</span>
                        <span className="font-medium">{selectedAllocationForDetails.remoteUser || "-"}</span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-muted-foreground block text-[11px]">E-mail de Acesso:</span>
                        <span className="font-medium">{selectedAllocationForDetails.deviceEmail || "-"}</span>
                      </div>
                      {selectedAllocationForDetails.term?.serialOrImei && (
                        <div className="col-span-2">
                          <span className="text-muted-foreground block text-[11px]">Nº de Série / Patrimônio:</span>
                          <span className="font-mono text-xs font-medium">{selectedAllocationForDetails.term.serialOrImei}</span>
                        </div>
                      )}
                      {selectedAllocationForDetails.devicePassword && (
                        <div className="col-span-2 flex items-center justify-between bg-background p-2 rounded border">
                          <div>
                            <span className="text-muted-foreground block text-[10px]">Senha do Coletor:</span>
                            <span className="font-mono text-xs">
                              {showPasswordInDetails ? selectedAllocationForDetails.devicePassword : "••••••••••••"}
                            </span>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => setShowPasswordInDetails(!showPasswordInDetails)}
                            className="h-7 w-7 text-muted-foreground hover:text-foreground"
                          >
                            {showPasswordInDetails ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Campos do Dispositivo Notebook / PC */}
                {selectedAllocationForDetails.allocationType === 'NOTEBOOK_DESKTOP' && (
                  <div className="p-3 bg-muted/40 rounded-lg border space-y-2">
                    <span className="font-semibold text-foreground flex items-center gap-1.5 text-xs">
                      <Laptop className="w-3.5 h-3.5 text-primary" />
                      Dados do Computador / Notebook
                    </span>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      {selectedAllocationForDetails.term?.serialOrImei ? (
                        <div className="col-span-2">
                          <span className="text-muted-foreground block text-[11px]">Nº de Série / Patrimônio:</span>
                          <span className="font-mono text-xs font-medium">{selectedAllocationForDetails.term.serialOrImei}</span>
                        </div>
                      ) : (
                        <div className="col-span-2">
                          <span className="text-muted-foreground block text-[11px]">Equipamento:</span>
                          <span className="font-medium">{selectedAllocationForDetails.item?.name}</span>
                        </div>
                      )}
                      {selectedAllocationForDetails.term?.deviceValue && (
                        <div>
                          <span className="text-muted-foreground block text-[11px]">Valor Estimado:</span>
                          <span className="font-medium">{maskCurrency(String(selectedAllocationForDetails.term.deviceValue))}</span>
                        </div>
                      )}
                      {selectedAllocationForDetails.term?.deliveryCondition && (
                        <div>
                          <span className="text-muted-foreground block text-[11px]">Condição:</span>
                          <span className="font-medium">{selectedAllocationForDetails.term.deliveryCondition}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Observações */}
                {selectedAllocationForDetails.notes && (
                  <div className="p-3 bg-muted/40 rounded-lg border">
                    <span className="text-muted-foreground block text-[11px] mb-1">Observações:</span>
                    <p className="text-foreground whitespace-pre-wrap">{selectedAllocationForDetails.notes}</p>
                  </div>
                )}
              </div>
            ) : (
              /* MODO DE EDIÇÃO DA ALOCAÇÃO */
              <div className="space-y-3.5 py-2">
                <div className="space-y-1">
                  <Label className="text-xs">Destinatário <span className="text-destructive ml-0.5">*</span></Label>
                  <Input
                    value={editFormData.recipient}
                    onChange={(e) => setEditFormData({ ...editFormData, recipient: e.target.value })}
                    className="h-8 text-xs"
                    placeholder="Nome do colaborador..."
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Filial <span className="text-destructive ml-0.5">*</span></Label>
                    <Select 
                      value={editFormData.branchId} 
                      onValueChange={(v) => setEditFormData({ ...editFormData, branchId: v })}
                    >
                      <SelectTrigger className="h-8 text-xs bg-background">
                        <SelectValue placeholder="Selecione uma filial..." />
                      </SelectTrigger>
                      <SelectContent>
                        {branches.map((b: any) => (
                          <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">Tipo de Alocação</Label>
                    <Select 
                      value={editFormData.allocationType} 
                      onValueChange={(v: any) => setEditFormData({ ...editFormData, allocationType: v })}
                    >
                      <SelectTrigger className="h-8 text-xs bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="CELULAR_TABLET">Celular / Tablet</SelectItem>
                        <SelectItem value="NOTEBOOK_DESKTOP">Notebook / PC</SelectItem>
                        <SelectItem value="COLETOR">Coletor</SelectItem>
                        <SelectItem value="OUTROS">Outros</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Campos Celular / Tablet no Edit */}
                {editFormData.allocationType === 'CELULAR_TABLET' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-lg bg-muted/40 border">
                    <div className="space-y-1">
                      <Label className="text-xs">RCA</Label>
                      <Input
                        value={editFormData.rca}
                        onChange={(e) => setEditFormData({ ...editFormData, rca: e.target.value })}
                        className="h-8 text-xs bg-background"
                        placeholder="Ex: 1234"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Linha / Chip</Label>
                      <Input
                        mask="phone"
                        value={editFormData.phoneNumber}
                        onChange={(e) => setEditFormData({ ...editFormData, phoneNumber: e.target.value })}
                        className="h-8 text-xs bg-background"
                        placeholder="(86) 99999-9999"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">E-mail do Aparelho</Label>
                      <Input
                        type="email"
                        value={editFormData.deviceEmail}
                        onChange={(e) => setEditFormData({ ...editFormData, deviceEmail: e.target.value })}
                        className="h-8 text-xs bg-background"
                        placeholder="aparelho@serrana.agr.br"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Senha do E-mail</Label>
                      <div className="relative">
                        <Input
                          type={showEditPassword ? "text" : "password"}
                          value={editFormData.devicePassword}
                          onChange={(e) => setEditFormData({ ...editFormData, devicePassword: e.target.value })}
                          className="h-8 text-xs pr-8 bg-background font-mono"
                          placeholder="Senha do aparelho..."
                        />
                        <button
                          type="button"
                          onClick={() => setShowEditPassword(!showEditPassword)}
                          className="absolute right-2 top-2 text-muted-foreground hover:text-foreground"
                        >
                          {showEditPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Campos Coletor no Edit */}
                {editFormData.allocationType === 'COLETOR' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-lg bg-muted/40 border">
                    <div className="space-y-1 sm:col-span-2">
                      <Label className="text-xs">Usuário Remoto</Label>
                      <Input
                        value={editFormData.remoteUser}
                        onChange={(e) => setEditFormData({ ...editFormData, remoteUser: e.target.value })}
                        className="h-8 text-xs bg-background"
                        placeholder="Ex: coletor01"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">E-mail de Acesso</Label>
                      <Input
                        type="email"
                        value={editFormData.deviceEmail}
                        onChange={(e) => setEditFormData({ ...editFormData, deviceEmail: e.target.value })}
                        className="h-8 text-xs bg-background"
                        placeholder="coletor@serrana.agr.br"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Senha do Coletor</Label>
                      <div className="relative">
                        <Input
                          type={showEditPassword ? "text" : "password"}
                          value={editFormData.devicePassword}
                          onChange={(e) => setEditFormData({ ...editFormData, devicePassword: e.target.value })}
                          className="h-8 text-xs pr-8 bg-background font-mono"
                          placeholder="Senha..."
                        />
                        <button
                          type="button"
                          onClick={() => setShowEditPassword(!showEditPassword)}
                          className="absolute right-2 top-2 text-muted-foreground hover:text-foreground"
                        >
                          {showEditPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Nº de Série / IMEI / Patrimônio para Celular, Coletor, Computador ou item com termo */}
                {(selectedAllocationForDetails.term || editFormData.allocationType !== 'OUTROS') && (
                  <div className="space-y-1">
                    <Label className="text-xs">Nº de Série / IMEI / Patrimônio</Label>
                    <Input
                      value={editFormData.serialOrImei}
                      onChange={(e) => setEditFormData({ ...editFormData, serialOrImei: e.target.value })}
                      className="h-8 text-xs bg-background font-mono"
                      placeholder="Ex: IMEI, Service Tag, Serial ou Patrimônio..."
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <Label className="text-xs">Observações</Label>
                  <Textarea
                    value={editFormData.notes}
                    onChange={(e) => setEditFormData({ ...editFormData, notes: e.target.value })}
                    className="h-16 text-xs bg-background"
                    placeholder="Informações adicionais..."
                  />
                </div>
              </div>
            )}

            <DialogFooter className="gap-2 pt-3 border-t flex flex-row justify-end">
              {!isEditingAllocation ? (
                <>
                  {canEdit && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setIsEditingAllocation(true)}
                      className="text-xs gap-1.5"
                    >
                      <Edit className="w-3.5 h-3.5" />
                      Editar Alocação
                    </Button>
                  )}
                  {Math.max(0, selectedAllocationForDetails.quantity - (selectedAllocationForDetails.returnedQuantity || 0)) > 0 && canEdit && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const targetAlloc = selectedAllocationForDetails;
                        setSelectedAllocationForDetails(null);
                        setSelectedAllocationForReturn(targetAlloc);
                      }}
                      className="text-xs gap-1.5 border-primary/40 text-primary hover:bg-primary/10"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Devolver
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    onClick={() => setSelectedAllocationForDetails(null)}
                    className="text-xs"
                  >
                    Fechar
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsEditingAllocation(false)}
                    disabled={isSavingEdit}
                    className="text-xs"
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleSaveAllocationEdit}
                    disabled={isSavingEdit}
                    className="text-xs"
                  >
                    {isSavingEdit ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                        Salvando...
                      </>
                    ) : (
                      "Salvar Alterações"
                    )}
                  </Button>
                </>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Modal de Devolução */}
      {selectedAllocationForReturn && (
        <ReturnAllocationModal
          isOpen={!!selectedAllocationForReturn}
          onClose={() => setSelectedAllocationForReturn(null)}
          allocation={selectedAllocationForReturn}
          onSuccess={() => {
            refetch();
            queryClient.invalidateQueries({ queryKey: ['responsibilityTerms'] });
          }}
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

      {/* Modal de Exportação */}
      <ExportReportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        module="allocations"
        title="Exportar Saídas e Equipamentos em Uso"
        branches={branches}
        categories={categories}
        initialFilters={{
          branchId: branchFilter,
          status: statusFilter,
          typeOrCategory: categoryFilter,
          search: search,
        }}
        onExport={handleExportAllocations}
        filteredCount={filteredAllocations.length}
      />
    </div>
  );
}
