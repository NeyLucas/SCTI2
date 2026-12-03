import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Edit,
  Loader2,
  Lock,
  MoreVertical,
  Plus,
  Search,
  ShieldAlert,
  Trash,
  UserCog,
  Users,
} from 'lucide-react';
import { api } from '@/lib/api';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DataTablePagination, usePagination } from '@/components/common/DataTablePagination';
import { useAllPermissions } from '@/hooks/usePermissions';
import { VaultModal } from './VaultModal';
import type { AdminPasswordVault, VaultCandidate } from '@/types';

export function AdminVaultsPanel() {
  const queryClient = useQueryClient();
  const { isSystemAdmin, department, checkPermission } = useAllPermissions();

  const canCreate = Boolean(isSystemAdmin || checkPermission('passwords', 'create'));
  const canEdit = Boolean(isSystemAdmin || checkPermission('passwords', 'edit'));
  const canDelete = Boolean(isSystemAdmin || checkPermission('passwords', 'delete'));

  const [searchTerm, setSearchTerm] = useState('');
  const [vaultModalOpen, setVaultModalOpen] = useState(false);
  const [editingVault, setEditingVault] = useState<AdminPasswordVault | null>(null);
  const [vaultToDelete, setVaultToDelete] = useState<AdminPasswordVault | null>(null);

  const [transferVault, setTransferVault] = useState<AdminPasswordVault | null>(null);
  const [newManagerUserId, setNewManagerUserId] = useState('');
  const [transferReason, setTransferReason] = useState('');

  const { data: vaults = [], isLoading } = useQuery<AdminPasswordVault[]>({
    queryKey: ['password-vaults', 'admin'],
    queryFn: async () => {
      const res = await api.get('/password-vaults/admin');
      return res.data;
    },
  });

  const transferCandidateDeptIds = useMemo(() => {
    if (!transferVault) return [] as string[];
    if (!transferVault.isShared && transferVault.departmentId) {
      return [transferVault.departmentId];
    }
    if (transferVault.isShared && !transferVault.allDepartments) {
      return transferVault.allowedDepartments.map((d) => d.id);
    }
    return [] as string[];
  }, [transferVault]);

  const { data: transferCandidates = [], isLoading: loadingTransferCandidates } = useQuery<
    VaultCandidate[]
  >({
    queryKey: ['password-vault-transfer-candidates', transferVault?.id, transferCandidateDeptIds],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set('excludeSelf', 'true');
      if (transferCandidateDeptIds.length > 0) {
        params.set('departmentIds', transferCandidateDeptIds.join(','));
      }
      const res = await api.get(`/password-vaults/admin/candidates?${params.toString()}`);
      return res.data;
    },
    enabled: Boolean(transferVault),
  });

  const deleteMutation = useMutation({
    mutationFn: async (vaultId: string) => {
      await api.delete(`/password-vaults/${vaultId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['password-vaults', 'admin'] });
      queryClient.invalidateQueries({ queryKey: ['password-vaults', 'mine'] });
      setVaultToDelete(null);
      toast.success('Cofre excluído com sucesso.');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || 'Erro ao excluir cofre.');
      setVaultToDelete(null);
    },
  });

  const transferMutation = useMutation({
    mutationFn: async () => {
      if (!transferVault) return;
      const res = await api.post(`/password-vaults/${transferVault.id}/transfer-manager`, {
        newManagerUserId,
        reason: transferReason.trim(),
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['password-vaults', 'admin'] });
      queryClient.invalidateQueries({ queryKey: ['password-vaults', 'mine'] });
      setTransferVault(null);
      setNewManagerUserId('');
      setTransferReason('');
      toast.success('Gerência emergencial transferida e auditada.');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || 'Erro ao transferir gerência.');
    },
  });

  const filteredVaults = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return vaults;
    return vaults.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        (v.description || '').toLowerCase().includes(q) ||
        (v.department?.name || '').toLowerCase().includes(q) ||
        v.allowedDepartments.some((d) => d.name.toLowerCase().includes(q)) ||
        v.managers.some((m) => m.name.toLowerCase().includes(q))
    );
  }, [vaults, searchTerm]);

  const {
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedVaults,
  } = usePagination(filteredVaults, 10);

  const openTransferDialog = (vault: AdminPasswordVault) => {
    setTransferVault(vault);
    setNewManagerUserId('');
    setTransferReason('');
  };

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newManagerUserId) {
      toast.error('Selecione o novo gerente.');
      return;
    }
    if (transferReason.trim().length < 5) {
      toast.error('Informe um motivo com pelo menos 5 caracteres.');
      return;
    }
    transferMutation.mutate();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-card p-3 rounded-lg border border-border">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar cofre, setor ou gerente..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 w-full h-9 text-xs"
          />
        </div>
        {canCreate && (
          <Button
            size="sm"
            className="h-9 shrink-0"
            onClick={() => {
              setEditingVault(null);
              setVaultModalOpen(true);
            }}
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Novo Cofre
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cofre</TableHead>
                <TableHead>Escopo</TableHead>
                <TableHead className="hidden md:table-cell">Gerentes</TableHead>
                <TableHead className="text-right">Membros</TableHead>
                <TableHead className="text-right">Credenciais</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    Carregando cofres...
                  </TableCell>
                </TableRow>
              ) : filteredVaults.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    Nenhum cofre encontrado.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedVaults.map((vault) => (
                  <TableRow key={vault.id}>
                    <TableCell>
                      <div className="flex items-start gap-2.5">
                        {vault.isShared ? (
                          <Users className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                        ) : (
                          <Lock className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div className="font-medium text-foreground">{vault.name}</div>
                          {vault.description && (
                            <div className="text-xs text-muted-foreground truncate max-w-[240px]">
                              {vault.description}
                            </div>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {vault.isShared ? (
                        <div className="flex flex-wrap gap-1">
                          <Badge variant="secondary" className="text-xs">
                            Compartilhado
                          </Badge>
                          {vault.allDepartments ? (
                            <Badge variant="outline" className="text-xs">
                              Todos os setores
                            </Badge>
                          ) : (
                            vault.allowedDepartments.map((d) => (
                              <Badge key={d.id} variant="outline" className="text-xs">
                                {d.name}
                              </Badge>
                            ))
                          )}
                        </div>
                      ) : (
                        <Badge variant="outline" className="text-xs">
                          Setorial · {vault.department?.name || 'Sem setor'}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {vault.managers.length === 0 ? (
                        <span className="text-xs text-destructive font-medium">Sem gerente</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {vault.managers.map((m) => (
                            <Badge key={m.id} variant="outline" className="text-xs">
                              {m.name}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-sm">
                      {vault._count.members}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-sm">
                      {vault._count.passwords}
                    </TableCell>
                    <TableCell className="text-right">
                      {(() => {
                        const canEditVaultRow = isSystemAdmin || (canEdit && vault.myRole === 'MANAGER');
                        const canDeleteVaultRow = isSystemAdmin || (canDelete && vault.myRole === 'MANAGER');
                        const hasAnyAction = canEditVaultRow || isSystemAdmin || canDeleteVaultRow;

                        if (!hasAnyAction) {
                          return <span className="text-xs text-muted-foreground">-</span>;
                        }

                        return (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <MoreVertical className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {canEditVaultRow && (
                                <DropdownMenuItem
                                  onClick={() => {
                                    setEditingVault(vault);
                                    setVaultModalOpen(true);
                                  }}
                                  className="cursor-pointer"
                                >
                                  <Edit className="w-4 h-4 mr-2" /> Editar
                                </DropdownMenuItem>
                              )}
                              {isSystemAdmin && (
                                <DropdownMenuItem
                                  onClick={() => openTransferDialog(vault)}
                                  className="cursor-pointer"
                                >
                                  <UserCog className="w-4 h-4 mr-2" /> Transferir Gerência
                                </DropdownMenuItem>
                              )}
                              {canDeleteVaultRow && (
                                <DropdownMenuItem
                                  onClick={() => {
                                    if (vault._count.passwords > 0) {
                                      toast.error(
                                        'Remova todas as credenciais do cofre antes de excluí-lo.'
                                      );
                                      return;
                                    }
                                    setVaultToDelete(vault);
                                  }}
                                  className="cursor-pointer text-destructive focus:bg-destructive/10"
                                >
                                  <Trash className="w-4 h-4 mr-2" /> Excluir
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        );
                      })()}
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
            itemLabel="cofres"
          />
        </CardContent>
      </Card>

      <VaultModal
        open={vaultModalOpen}
        onOpenChange={setVaultModalOpen}
        vaultToEdit={editingVault}
        isSystemAdmin={isSystemAdmin}
        userDepartment={department}
      />

      <Dialog
        open={Boolean(transferVault)}
        onOpenChange={(isOpen) => !isOpen && setTransferVault(null)}
      >
        <DialogContent className="sm:max-w-[480px]">
          <form onSubmit={handleTransferSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-primary" />
                Transferir Gerência — {transferVault?.name}
              </DialogTitle>
              <DialogDescription className="sr-only">
                Transferência emergencial auditada de gerência de cofre.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="grid gap-2">
                <Label htmlFor="transfer-user">
                  Novo Gerente <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={newManagerUserId}
                  onValueChange={setNewManagerUserId}
                  disabled={loadingTransferCandidates}
                >
                  <SelectTrigger id="transfer-user" className="bg-background">
                    <SelectValue
                      placeholder={
                        loadingTransferCandidates
                          ? 'Carregando colaboradores...'
                          : 'Selecione o colaborador'
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {transferCandidates.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name} {c.department?.name ? `(${c.department.name})` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="transfer-reason">
                  Motivo (Auditado) <span className="text-destructive">*</span>
                </Label>
                <Textarea
                  id="transfer-reason"
                  value={transferReason}
                  onChange={(e) => setTransferReason(e.target.value)}
                  placeholder="Descreva o motivo operacional ou emergencial (mín. 5 caracteres)"
                  rows={3}
                  maxLength={300}
                  required
                />
              </div>
            </div>

            <DialogFooter className="gap-3 pt-4 border-t mt-2 flex flex-row justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setTransferVault(null)}
                disabled={transferMutation.isPending}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={transferMutation.isPending}>
                {transferMutation.isPending && (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                )}
                Transferir Gerência
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(vaultToDelete)}
        onOpenChange={(isOpen) => !isOpen && setVaultToDelete(null)}
        title="Excluir Cofre"
        description={`Tem certeza que deseja excluir o cofre "${vaultToDelete?.name}"?`}
        confirmText="Excluir"
        loadingText="Excluindo..."
        onConfirm={async () => {
          if (vaultToDelete) {
            await deleteMutation.mutateAsync(vaultToDelete.id);
          }
        }}
      />
    </div>
  );
}
