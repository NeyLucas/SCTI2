import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Search, Filter, Download, RotateCcw, Edit, Trash2, CheckCircle2, Clock, Smartphone, Laptop, ScanBarcode, Box } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { generateResponsibilityTermPdf } from '@/services/reportService';
import { isValidCpf, isValidEmail, isValidPhone } from '@/lib/masks';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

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

  // Busca termos
  const { data: terms = [], isLoading, refetch } = useQuery<any[]>({
    queryKey: ['responsibilityTerms', statusFilter, branchFilter, categoryFilter, search],
    queryFn: async () => {
      const res = await api.get('/terms', {
        params: {
          status: statusFilter,
          branchId: branchFilter,
          category: categoryFilter,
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
        return <Laptop className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />;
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
              <TableHead className="w-[150px] text-xs font-bold">Autenticação</TableHead>
              <TableHead className="text-xs font-bold">Colaborador (Recebedor)</TableHead>
              <TableHead className="text-xs font-bold">Dispositivo</TableHead>
              <TableHead className="text-xs font-bold">Filial</TableHead>
              <TableHead className="text-xs font-bold">Data Entrega</TableHead>
              <TableHead className="text-xs font-bold">Status</TableHead>
              <TableHead className="text-right text-xs font-bold pr-4">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground text-xs">
                  Carregando termos de responsabilidade...
                </TableCell>
              </TableRow>
            ) : terms.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-12 text-muted-foreground text-xs">
                  Nenhum termo de responsabilidade encontrado.
                </TableCell>
              </TableRow>
            ) : (
              terms.map((term: any) => {
                const isActive = term.status === 'ACTIVE';
                return (
                  <TableRow key={term.id} className="hover:bg-muted/20 transition-colors">
                    <TableCell className="font-mono text-xs font-semibold text-primary">
                      {term.authCode || `TR-${term.termNumber}`}
                    </TableCell>

                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium text-xs text-foreground">{term.recipientName}</span>
                        <span className="text-[11px] text-muted-foreground">
                          CPF: {formatCpf(term.recipientCpf)}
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
                            {term.category && ` • ${term.category}`}
                          </span>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="text-xs text-foreground">
                      {term.branch?.name || 'Geral'}
                    </TableCell>

                    <TableCell className="text-xs text-muted-foreground">
                      {term.deliveryDate ? format(new Date(term.deliveryDate), 'dd/MM/yyyy', { locale: ptBR }) : '-'}
                    </TableCell>

                    <TableCell>
                      {isActive ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300/50">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          Ativo / Em Posse
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-300/40">
                          <Clock className="w-3 h-3 text-slate-500" />
                          Devolvido
                        </span>
                      )}
                    </TableCell>

                    <TableCell className="text-right pr-4">
                      <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                        {/* Baixar PDF */}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleDownloadPdf(term)}
                          className="h-8 px-2.5 text-xs gap-1.5 rounded-lg border-primary/30 hover:bg-primary/5 hover:text-primary"
                          title="Baixar Termo em PDF"
                        >
                          <Download className="w-3.5 h-3.5" />
                          PDF
                        </Button>

                        {/* Registrar Devolução / Baixa */}
                        {isActive && canEdit && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenReturnModal(term)}
                            className="h-8 px-2 text-xs gap-1 rounded-lg border-amber-500/30 text-amber-600 hover:bg-amber-500/10 hover:text-amber-700 dark:text-amber-400"
                            title="Registrar Devolução"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Baixa
                          </Button>
                        )}

                        {/* Editar */}
                        {canEdit && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => handleOpenEditModal(term)}
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            title="Editar Informações do Termo"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </Button>
                        )}

                        {/* Excluir */}
                        {canDelete && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => setTermToDelete(term.id)}
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            title="Excluir Termo"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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
      </div>

      {/* Modal de Devolução (Baixa) */}
      <Dialog open={returnModalOpen} onOpenChange={setReturnModalOpen}>
        <DialogContent className="max-w-md rounded-2xl">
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
                  <span className="font-medium text-foreground">{termToReturn.deviceName}</span> ({termToReturn.serialOrImei})
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Data da Devolução</Label>
                <Input
                  type="date"
                  value={returnDate}
                  onChange={(e) => setReturnDate(e.target.value)}
                  className="h-9 text-xs rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Condição na Devolução</Label>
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
              {isSubmittingReturn ? 'Salvando...' : 'Confirmar Devolução'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Edição de Termo */}
      <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
        <DialogContent className="max-w-lg rounded-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <Edit className="w-4 h-4 text-primary" />
              Editar Termo de Responsabilidade
            </DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-xs">Nome do Colaborador *</Label>
              <Input
                value={editFormData.recipientName || ''}
                onChange={(e) => setEditFormData({ ...editFormData, recipientName: e.target.value })}
                className="h-9 text-xs rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">CPF *</Label>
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
              <Label className="text-xs">E-mail do Colaborador *</Label>
              <Input
                value={editFormData.recipientEmail || ''}
                onChange={(e) => setEditFormData({ ...editFormData, recipientEmail: e.target.value })}
                className="h-9 text-xs rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Telefone / Contato do Colaborador *</Label>
              <Input
                mask="phone"
                value={editFormData.recipientPhone || ''}
                onChange={(e) => setEditFormData({ ...editFormData, recipientPhone: e.target.value })}
                className="h-9 text-xs rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Dispositivo (Modelo) *</Label>
              <Input
                value={editFormData.deviceName || ''}
                onChange={(e) => setEditFormData({ ...editFormData, deviceName: e.target.value })}
                className="h-9 text-xs rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Serial / IMEI / Cód. Barras *</Label>
              <Input
                value={editFormData.serialOrImei || ''}
                onChange={(e) => setEditFormData({ ...editFormData, serialOrImei: e.target.value })}
                className="h-9 text-xs rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Valor do Equipamento (R$)</Label>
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
              <Label className="text-xs">E-mail do Aparelho (Opcional)</Label>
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
              {isSubmittingEdit ? 'Salvando...' : 'Salvar Alterações'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
