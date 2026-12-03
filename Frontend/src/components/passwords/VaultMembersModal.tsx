import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Trash, UserPlus } from 'lucide-react';
import { api } from '@/lib/api';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { getAvatarColor, getAvatarUrl } from '@/lib/utils';
import { useKeyedAsyncAction } from '@/hooks/useAsyncAction';
import type {
  PasswordVault,
  PasswordVaultMember,
  VaultCandidate,
  VaultRole,
} from '@/types';

interface VaultMembersModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vault: PasswordVault | null;
  currentUserId?: string;
}

const ROLE_LABELS: Record<VaultRole, string> = {
  MANAGER: 'Gerente',
  EDITOR: 'Editor',
  VIEWER: 'Visualizador',
};

export function VaultMembersModal({
  open,
  onOpenChange,
  vault,
  currentUserId,
}: VaultMembersModalProps) {
  const queryClient = useQueryClient();
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedRole, setSelectedRole] = useState<VaultRole>('VIEWER');
  const [memberToRemove, setMemberToRemove] = useState<PasswordVaultMember | null>(null);
  const roleAction = useKeyedAsyncAction<string>();

  const vaultId = vault?.id;

  const { data: members = [], isLoading: loadingMembers } = useQuery<PasswordVaultMember[]>({
    queryKey: ['password-vault-members', vaultId],
    queryFn: async () => {
      const res = await api.get(`/password-vaults/${vaultId}/members`);
      return res.data;
    },
    enabled: open && Boolean(vaultId),
  });

  const { data: candidates = [], isLoading: loadingCandidates } = useQuery<VaultCandidate[]>({
    queryKey: ['password-vault-candidates', vaultId],
    queryFn: async () => {
      const res = await api.get(`/password-vaults/${vaultId}/candidates`);
      return res.data;
    },
    enabled: open && Boolean(vaultId),
  });

  const activeManagersCount = useMemo(
    () =>
      members.filter((m) => m.role === 'MANAGER' && m.user.status !== 'INACTIVE').length,
    [members]
  );

  const invalidateVaultQueries = () => {
    if (vaultId) {
      queryClient.invalidateQueries({ queryKey: ['password-vault-members', vaultId] });
      queryClient.invalidateQueries({ queryKey: ['password-vault-candidates', vaultId] });
    }
    queryClient.invalidateQueries({ queryKey: ['password-vaults', 'mine'] });
    queryClient.invalidateQueries({ queryKey: ['password-vaults', 'admin'] });
  };

  const addMemberMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post(`/password-vaults/${vaultId}/members`, {
        userId: selectedUserId,
        role: selectedRole,
      });
      return res.data;
    },
    onSuccess: () => {
      invalidateVaultQueries();
      setSelectedUserId('');
      setSelectedRole('VIEWER');
      toast.success('Membro adicionado ao cofre.');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || 'Erro ao adicionar membro.');
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: VaultRole }) => {
      const res = await api.put(`/password-vaults/${vaultId}/members/${userId}`, { role });
      return res.data;
    },
    onSuccess: () => {
      invalidateVaultQueries();
      toast.success('Papel atualizado.');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || 'Erro ao atualizar papel.');
    },
  });

  const removeMemberMutation = useMutation({
    mutationFn: async (userId: string) => {
      await api.delete(`/password-vaults/${vaultId}/members/${userId}`);
    },
    onSuccess: () => {
      invalidateVaultQueries();
      setMemberToRemove(null);
      toast.success('Membro removido do cofre.');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || 'Erro ao remover membro.');
      setMemberToRemove(null);
    },
  });

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) {
      toast.error('Selecione um colaborador para adicionar.');
      return;
    }
    addMemberMutation.mutate();
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[620px]">
          <DialogHeader>
            <DialogTitle>Membros — {vault?.name}</DialogTitle>
            <DialogDescription className="sr-only">
              Gerenciamento de membros e papéis do cofre selecionado.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddMember} className="flex flex-col sm:flex-row gap-2">
            <Select
              value={selectedUserId}
              onValueChange={setSelectedUserId}
              disabled={loadingCandidates || candidates.length === 0}
            >
              <SelectTrigger className="flex-1 bg-background h-9 text-xs">
                <SelectValue
                  placeholder={
                    loadingCandidates
                      ? 'Carregando elegíveis...'
                      : candidates.length === 0
                      ? 'Nenhum colaborador elegível disponível'
                      : 'Selecionar colaborador...'
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {candidates.map((cand) => (
                  <SelectItem key={cand.id} value={cand.id} className="text-xs">
                    {cand.name}
                    {cand.department?.name ? ` (${cand.department.name})` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={selectedRole}
              onValueChange={(val) => setSelectedRole(val as VaultRole)}
            >
              <SelectTrigger className="w-full sm:w-[150px] bg-background h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="VIEWER" className="text-xs">Visualizador</SelectItem>
                <SelectItem value="EDITOR" className="text-xs">Editor</SelectItem>
                <SelectItem value="MANAGER" className="text-xs">Gerente</SelectItem>
              </SelectContent>
            </Select>

            <Button
              type="submit"
              size="sm"
              className="h-9 shrink-0"
              disabled={!selectedUserId || addMemberMutation.isPending}
            >
              {addMemberMutation.isPending ? (
                <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
              ) : (
                <UserPlus className="w-4 h-4 mr-1.5" />
              )}
              Adicionar
            </Button>
          </form>

          <div className="border border-border rounded-lg bg-background overflow-hidden">
            <div className="max-h-[340px] overflow-y-auto divide-y divide-border">
              {loadingMembers ? (
                <div className="p-8 flex items-center justify-center text-xs text-muted-foreground gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Carregando membros...
                </div>
              ) : members.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted-foreground">
                  Nenhum membro cadastrado neste cofre.
                </div>
              ) : (
                members.map((member) => {
                  const isSelf = member.user.id === currentUserId;
                  const isSoleManager =
                    member.role === 'MANAGER' &&
                    member.user.status !== 'INACTIVE' &&
                    activeManagersCount <= 1;

                  return (
                    <div
                      key={member.id}
                      className="px-3 py-2.5 flex items-center justify-between gap-3 hover:bg-muted/40 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar className="h-8 w-8 shrink-0">
                          <AvatarImage src={getAvatarUrl(member.user.avatar)} alt={member.user.name} />
                          <AvatarFallback className={`${getAvatarColor(member.user.name)} text-white text-xs`}>
                            {member.user.name.slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-medium text-foreground truncate">
                              {member.user.name}
                            </span>
                            {isSelf && (
                              <Badge variant="secondary" className="text-[11px]">
                                Você
                              </Badge>
                            )}
                            {member.user.department?.name && (
                              <Badge variant="outline" className="text-[11px]">
                                {member.user.department.name}
                              </Badge>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground truncate">
                            {member.user.email}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Select
                          value={member.role}
                          onValueChange={(val) =>
                            roleAction.run(member.user.id, async () => {
                              try {
                                await updateRoleMutation.mutateAsync({
                                  userId: member.user.id,
                                  role: val as VaultRole,
                                });
                              } catch {
                                // Erro já tratado no onError da mutation
                              }
                            })
                          }
                          disabled={roleAction.isLoading(member.user.id)}
                        >
                          <SelectTrigger
                            className="h-8 w-[132px] text-xs bg-background"
                            title={
                              isSoleManager
                                ? 'Último gerente ativo do cofre'
                                : `Papel atual: ${ROLE_LABELS[member.role]}`
                            }
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="MANAGER" className="text-xs">
                              Gerente
                            </SelectItem>
                            <SelectItem
                              value="EDITOR"
                              className="text-xs"
                              disabled={isSoleManager}
                            >
                              Editor
                            </SelectItem>
                            <SelectItem
                              value="VIEWER"
                              className="text-xs"
                              disabled={isSoleManager}
                            >
                              Visualizador
                            </SelectItem>
                          </SelectContent>
                        </Select>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                          disabled={isSoleManager || removeMemberMutation.isPending}
                          title={
                            isSoleManager
                              ? 'O cofre deve manter pelo menos um gerente ativo'
                              : 'Remover membro'
                          }
                          onClick={() => setMemberToRemove(member)}
                        >
                          <Trash className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <DialogFooter className="gap-3 pt-4 border-t mt-2 flex flex-row justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(memberToRemove)}
        onOpenChange={(isOpen) => !isOpen && setMemberToRemove(null)}
        title="Remover Membro"
        description={`Remover "${memberToRemove?.user.name}" do cofre "${vault?.name}"?`}
        confirmText="Remover"
        loadingText="Removendo..."
        onConfirm={async () => {
          if (memberToRemove) {
            await removeMemberMutation.mutateAsync(memberToRemove.user.id);
          }
        }}
      />
    </>
  );
}
