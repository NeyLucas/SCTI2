import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Search, Filter, Download, RotateCcw, Edit, Trash2, CheckCircle2, Clock, Smartphone, Laptop, ScanBarcode, Box, UploadCloud, FileCheck, X, Loader2, MoreHorizontal } from 'lucide-react';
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
import { generateResponsibilityTermPdf } from '@/services/reportService';
import { isValidCpf, isValidEmail, isValidPhone } from '@/lib/masks';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { downloadFile } from '@/lib/utils';

import { usePermissions } from '@/hooks/usePermissions';

interface TermsTabProps {
  branches?: any[];
  categories?: any[];
}

export function TermsTab({ branches = [], categories = [] }: TermsTabProps) {
  const { canEdit, canDelete } = usePermissions("inventory");
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [signatureFilter, setSignatureFilter] = useState('ALL');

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

  const branchList = branches.length > 0 ? branches : fetchedBranches;
  const categoryList = categories.length > 0 ? categories : fetchedCategories;

  // Ordena alfabeticamente para melhor visualização
  const sortedBranches = [...branchList].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  const sortedCategories = [...categoryList].sort((a, b) => (a.name || '').localeCompare(b.name || ''));

  // Modais
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [termToReturn, setTermToReturn] = useState<any | null>(null);
  const [returnCondition, setReturnCondition] = useState('Devolvido em perfeito estado');
  const [returnDate, setReturnDate] = useState(new Date().toISOString().split('T')[0]);
  const [isSubmittingReturn, setIsSubmittingReturn] = useState(false);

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

  const handleDownloadPdf = async (term: any) => {
    try {
      toast.loading('Gerando PDF...', { id: 'term-pdf' });
      await generateResponsibilityTermPdf(term);
      toast.success('PDF baixado com sucesso!', { id: 'term-pdf' });
    } catch (error) {
      console.error(error);
      toast.error('Erro ao gerar PDF do termo.', { id: 'term-pdf' });
    }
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
      setRemoveSignedConfirmOpen(false);
      setTermToRemoveSigned(null);
    } catch (error: any) {
      console.error(error);
      const msg = error.response?.data?.error || 'Erro ao remover anexo do termo assinado.';
      toast.error(msg);
    } finally {
      setIsRemovingSigned(false);
    }
  };

  const handleOpenReturnModal = (term: any) => {
    setTermToReturn(term);
    setReturnCondition('Devolvido em perfeito estado');
    setReturnDate(new Date().toISOString().split('T')[0]);
    setReturnModalOpen(true);
  };

  const handleConfirmReturn = async () => {
    if (!termToReturn) return;
    try {
      setIsSubmittingReturn(true);
      await api.post(`/terms/${termToReturn.id}/return`, {
        returnCondition,
        returnDate,
      });
      toast.success('Devolução registrada com sucesso!');
      queryClient.invalidateQueries({ queryKey: ['responsibilityTerms'] });
      queryClient.invalidateQueries({ queryKey: ['inventoryAllocations'] });
      queryClient.invalidateQueries({ queryKey: ['inventoryItems'] });
      setReturnModalOpen(false);
      setTermToReturn(null);
    } catch (error: any) {
      console.error(error);
      toast.error(error.response?.data?.error || 'Erro ao registrar devolução');
    } finally {
      setIsSubmittingReturn(false);
    }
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

  const handleConfirmEdit = async () => {
    if (!termToEdit) return;
    if (!editFormData.recipientName?.trim() || !editFormData.recipientCpf?.trim() || !editFormData.recipientEmail?.trim() || !editFormData.recipientPhone?.trim() || !editFormData.deviceName?.trim() || !editFormData.serialOrImei?.trim()) {
      toast.error('Preencha os campos obrigatórios: Nome, CPF, E-mail, Telefone, Dispositivo e Serial/IMEI.');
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
      setEditModalOpen(false);
      setTermToEdit(null);
    } catch (error: any) {
      console.error(error);
      toast.error(error.response?.data?.error || 'Erro ao atualizar termo');
    } finally {
      setIsSubmittingEdit(false);
    }
  };

  const handleDeleteTerm = async () => {
    if (!termToDelete) return;
    try {
      await api.delete(`/terms/${termToDelete}`);
      toast.success('Termo excluído com sucesso');
      queryClient.invalidateQueries({ queryKey: ['responsibilityTerms'] });
      setTermToDelete(null);
    } catch (error: any) {
      console.error(error);
      toast.error('Erro ao excluir termo');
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
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por colaborador, CPF, IMEI ou autenticação..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 text-xs sm:text-sm h-9"
          />
        </div>

        <div className="flex flex-wrap gap-2 w-full sm:w-auto items-center justify-end">
          {/* Filtro Status */}
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[140px] h-9 text-xs">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Todos os Status</SelectItem>
              <SelectItem value="ACTIVE">Ativo / Em Posse</SelectItem>
              <SelectItem value="RETURNED">Devolvido</SelectItem>
            </SelectContent>
          </Select>

          {/* Filtro Assinatura */}
          <Select value={signatureFilter} onValueChange={setSignatureFilter}>
            <SelectTrigger className="w-[145px] h-9 text-xs">
              <SelectValue placeholder="Assinatura" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Todas Assinaturas</SelectItem>
              <SelectItem value="SIGNED">Assinado / Anexado</SelectItem>
              <SelectItem value="PENDING">Pendente de Anexo</SelectItem>
            </SelectContent>
          </Select>

          {/* Filtro Categoria */}
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-[140px] sm:w-[160px] h-9 text-xs">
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

          {/* Filtro Filial */}
          <Select value={branchFilter} onValueChange={setBranchFilter}>
            <SelectTrigger className="w-[150px] sm:w-[170px] h-9 text-xs">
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

      {/* Tabela de Termos */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-[150px] text-xs font-semibold">Código</TableHead>
              <TableHead className="text-xs font-semibold">Colaborador</TableHead>
              <TableHead className="text-xs font-semibold">Dispositivo</TableHead>
              <TableHead className="text-xs font-semibold">Filial</TableHead>
              <TableHead className="text-xs font-semibold">Condição</TableHead>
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
            ) : terms.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center py-12 text-muted-foreground text-xs">
                  Nenhum termo de responsabilidade encontrado.
                </TableCell>
              </TableRow>
            ) : (
              terms.map((term: any) => {
                const isActive = term.status === 'ACTIVE';
                return (
                  <TableRow
                    key={term.id}
                    className="hover:bg-muted/20 transition-colors cursor-pointer"
                    onClick={() => setSelectedTermDetails(term)}
                  >
                    <TableCell className="font-mono text-xs font-semibold text-primary whitespace-nowrap">
                      {term.authCode || `TR-${term.termNumber}`}
                    </TableCell>

                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium text-xs text-foreground">{term.recipientName}</span>
                        <span className="text-[11px] text-muted-foreground">
                          {formatCpf(term.recipientCpf)}
                          {term.recipientRole && ` • ${term.recipientRole}`}
                        </span>
                      </div>
                    </TableCell>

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
                      {term.branch?.name || 'Geral'}
                    </TableCell>

                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      <div className="flex flex-col">
                        <span className="text-foreground font-medium">
                          {isActive ? (term.deliveryCondition || 'Bom estado') : (term.returnCondition || 'Devolvido')}
                        </span>
                        {term.deviceValue ? (
                          <span className="text-[11px] text-muted-foreground">
                            {Number(term.deviceValue).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                          </span>
                        ) : null}
                      </div>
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

                    {/* Status Assinatura (Clicável para baixar o termo assinado) */}
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      {term.signedFileUrl ? (
                        <button
                          type="button"
                          onClick={() => handleDownloadSignedTerm(term)}
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 transition-colors whitespace-nowrap"
                          title={`Clique para baixar o termo assinado (${term.signedFileName || 'PDF'})`}
                        >
                          <Download className="w-3 h-3" />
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
                        {/* Baixar PDF Original (Modelo do Termo) */}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDownloadPdf(term)}
                          className="h-8 w-8 text-muted-foreground hover:text-primary"
                          title="Baixar Termo Gerado (PDF)"
                        >
                          <Download className="w-4 h-4" />
                        </Button>

                        {/* Anexar ou Substituir Termo Assinado */}
                        {canEdit && (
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

                        {/* Menu de Ações (...) */}
                        {(canEdit || canDelete) && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground">
                                <MoreHorizontal className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {isActive && canEdit && (
                                <DropdownMenuItem onClick={() => handleOpenReturnModal(term)} className="cursor-pointer">
                                  <RotateCcw className="w-4 h-4 mr-2 text-amber-600" />
                                  Registrar Devolução
                                </DropdownMenuItem>
                              )}
                              {canEdit && (
                                <DropdownMenuItem onClick={() => handleOpenEditModal(term)} className="cursor-pointer">
                                  <Edit className="w-4 h-4 mr-2" />
                                  Editar
                                </DropdownMenuItem>
                              )}
                              {canDelete && (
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
      </div>

      {/* Modal de Devolução (Baixa) */}
      <Dialog open={returnModalOpen} onOpenChange={setReturnModalOpen}>
        <DialogContent className="max-w-md rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-amber-600" />
              Registrar Devolução de Equipamento
            </DialogTitle>
          </DialogHeader>

          {termToReturn && (
            <div className="space-y-4 py-2">
              <div className="p-3 bg-muted/40 rounded-xl border text-xs space-y-1">
                <div>
                  <span className="font-semibold text-muted-foreground">Colaborador: </span>
                  <span className="font-medium text-foreground">{termToReturn.recipientName}</span>
                </div>
                <div>
                  <span className="font-semibold text-muted-foreground">Equipamento: </span>
                  <span className="font-medium text-foreground">{termToReturn.deviceName}</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Data da Devolução <span className="text-destructive ml-0.5">*</span></Label>
                <Input
                  type="date"
                  value={returnDate}
                  onChange={(e) => setReturnDate(e.target.value)}
                  className="h-9 text-xs rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Condição <span className="text-destructive ml-0.5">*</span></Label>
                <Select value={returnCondition} onValueChange={setReturnCondition}>
                  <SelectTrigger className="h-9 text-xs rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Devolvido em perfeito estado">Devolvido em perfeito estado</SelectItem>
                    <SelectItem value="Devolvido com desgaste natural">Devolvido com desgaste natural de uso</SelectItem>
                    <SelectItem value="Devolvido com avaria / defeito">Devolvido com avaria / defeito</SelectItem>
                    <SelectItem value="Extraviado / Não devolvido">Extraviado / Não devolvido</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2.5 pt-4 border-t mt-2 flex flex-row justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setReturnModalOpen(false)}
              className="rounded-xl"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isSubmittingReturn}
              onClick={handleConfirmReturn}
              className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white"
            >
              {isSubmittingReturn ? 'Salvando...' : 'Confirmar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Edição de Termo */}
      <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
        <DialogContent className="max-w-lg rounded-xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <Edit className="w-4 h-4 text-primary" />
              Editar Termo de Responsabilidade
            </DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-xs">Nome do Colaborador <span className="text-destructive ml-0.5">*</span></Label>
              <Input
                value={editFormData.recipientName || ''}
                onChange={(e) => setEditFormData({ ...editFormData, recipientName: e.target.value })}
                className="h-9 text-xs rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">CPF <span className="text-destructive ml-0.5">*</span></Label>
              <Input
                mask="cpf"
                value={editFormData.recipientCpf || ''}
                onChange={(e) => setEditFormData({ ...editFormData, recipientCpf: e.target.value })}
                className="h-9 text-xs rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Cargo / Função</Label>
              <Input
                value={editFormData.recipientRole || ''}
                onChange={(e) => setEditFormData({ ...editFormData, recipientRole: e.target.value })}
                className="h-9 text-xs rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">E-mail do Colaborador <span className="text-destructive ml-0.5">*</span></Label>
              <Input
                value={editFormData.recipientEmail || ''}
                onChange={(e) => setEditFormData({ ...editFormData, recipientEmail: e.target.value })}
                className="h-9 text-xs rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Telefone / Contato do Colaborador <span className="text-destructive ml-0.5">*</span></Label>
              <Input
                mask="phone"
                value={editFormData.recipientPhone || ''}
                onChange={(e) => setEditFormData({ ...editFormData, recipientPhone: e.target.value })}
                className="h-9 text-xs rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Dispositivo <span className="text-destructive ml-0.5">*</span></Label>
              <Input
                value={editFormData.deviceName || ''}
                onChange={(e) => setEditFormData({ ...editFormData, deviceName: e.target.value })}
                className="h-9 text-xs rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Serial / IMEI / Cód. Barras <span className="text-destructive ml-0.5">*</span></Label>
              <Input
                value={editFormData.serialOrImei || ''}
                onChange={(e) => setEditFormData({ ...editFormData, serialOrImei: e.target.value })}
                className="h-9 text-xs rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Valor do Equipamento</Label>
              <Input
                type="number"
                step="0.01"
                value={editFormData.deviceValue || ''}
                onChange={(e) => setEditFormData({ ...editFormData, deviceValue: e.target.value })}
                className="h-9 text-xs rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Número do Chip / Linha do Aparelho</Label>
              <Input
                mask="phone"
                value={editFormData.chipNumber || ''}
                onChange={(e) => setEditFormData({ ...editFormData, chipNumber: e.target.value })}
                className="h-9 text-xs rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">E-mail do Aparelho</Label>
              <Input
                value={editFormData.deviceEmail || ''}
                onChange={(e) => setEditFormData({ ...editFormData, deviceEmail: e.target.value })}
                className="h-9 text-xs rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Condição de Entrega</Label>
              <Input
                value={editFormData.deliveryCondition || ''}
                onChange={(e) => setEditFormData({ ...editFormData, deliveryCondition: e.target.value })}
                className="h-9 text-xs rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Previsão de Devolução</Label>
              <Input
                type="date"
                value={editFormData.expectedReturnDate || ''}
                onChange={(e) => setEditFormData({ ...editFormData, expectedReturnDate: e.target.value })}
                className="h-9 text-xs rounded-xl"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-xs">Observações do Termo</Label>
              <Textarea
                value={editFormData.notes || ''}
                onChange={(e) => setEditFormData({ ...editFormData, notes: e.target.value })}
                className="text-xs rounded-xl"
                rows={2}
              />
            </div>
          </div>

          <DialogFooter className="gap-2.5 pt-4 border-t mt-2 flex flex-row justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditModalOpen(false)}
              className="rounded-xl"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isSubmittingEdit}
              onClick={handleConfirmEdit}
              className="rounded-xl"
            >
              {isSubmittingEdit ? 'Salvando...' : 'Salvar'}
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
              {/* Card Resumo do Termo */}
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

              {/* Área de Seleção de Arquivo / Drag and Drop */}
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
                      const valid = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type.toLowerCase()) ||
                                    /\.(pdf|jpe?g|png|webp)$/i.test(file.name);
                      if (!valid) {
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
                    accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/*"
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

              {/* Observações */}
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
                {termToUpload.signedFileUrl && (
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
        onOpenChange={setRemoveSignedConfirmOpen}
        title="Remover Termo Assinado"
        description="Tem certeza que deseja remover o anexo assinado deste termo? O documento será excluído permanentemente do servidor."
        confirmText={isRemovingSigned ? "Removendo..." : "Sim, Remover"}
        cancelText="Cancelar"
        variant="destructive"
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
            { label: "Serial / IMEI", value: selectedTermDetails.serialOrImei || "-" },
            { label: "Filial", value: selectedTermDetails.branch?.name || "Geral" },
            { label: "Condição de Entrega", value: selectedTermDetails.deliveryCondition || "-" },
            { label: "Valor Estimado", value: selectedTermDetails.deviceValue ? Number(selectedTermDetails.deviceValue).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : "-" },
            { label: "Data de Entrega", value: selectedTermDetails.deliveryDate ? format(new Date(selectedTermDetails.deliveryDate), "dd/MM/yyyy", { locale: ptBR }) : "-" },
            { label: "Situação", value: selectedTermDetails.status === 'ACTIVE' ? "Em Posse" : `Devolvido (${selectedTermDetails.returnCondition || '-'})` },
            { label: "Observações", value: selectedTermDetails.notes || "-" },
          ]}
        />
      )}

      {/* Diálogo de Confirmação de Exclusão */}
      <ConfirmDialog
        open={!!termToDelete}
        onOpenChange={(open) => !open && setTermToDelete(null)}
        onConfirm={handleDeleteTerm}
        title="Excluir Termo de Responsabilidade"
        description="Tem certeza que deseja excluir permanentemente este termo de responsabilidade? O registro não poderá ser recuperado."
      />
    </div>
  );
}
