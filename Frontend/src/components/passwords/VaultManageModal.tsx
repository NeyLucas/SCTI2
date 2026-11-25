import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  FolderKey,
  Tags,
  Users,
  Settings2,
  Plus,
  Edit,
  Trash,
  UserPlus,
  Loader2,
  Save,
} from 'lucide-react';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
import { AnimatedTabs } from '@/components/ui/animated-tabs';
import { getAvatarColor, getAvatarUrl } from '@/lib/utils';
import type {
  PasswordCategoryItem,
  PasswordVault,
  PasswordVaultMember,
  VaultCandidate,
  VaultRole,
} from '@/types';

interface VaultManageModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vault: PasswordVault | null;
  currentUserId?: string;
  isManager: boolean;
  canCreateOrEdit: boolean;
  isSystemAdmin?: boolean;
}

const ROLE_LABELS: Record<VaultRole, string> = {
  MANAGER: 'Gerente',
  EDITOR: 'Editor',
  VIEWER: 'Visualizador',
};

export function VaultManageModal({
  open,
  onOpenChange,
  vault,
  currentUserId,
  isManager,
  canCreateOrEdit,
}: VaultManageModalProps) {
  const queryClient = useQueryClient();
  const vaultId = vault?.id;

  const [activeTab, setActiveTab] = useState<'categories' | 'members' | 'edit'>('categories');

  // Categorias state
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editCategoryValue, setEditCategoryValue] = useState('');
  const [categoryToDelete, setCategoryToDelete] = useState<PasswordCategoryItem | null>(null);

  // Membros state
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedRole, setSelectedRole] = useState<VaultRole>('VIEWER');
  const [memberToRemove, setMemberToRemove] = useState<PasswordVaultMember | null>(null);

  // Editar Cofre state
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');

  // Sincronizar ao abrir
  useEffect(() => {
    if (open && vault) {
      setEditName(vault.name || '');
      setEditDescription(vault.description || '');
      setNewCategoryName('');
      setEditingCategoryId(null);
      setSelectedUserId('');
      setSelectedRole('VIEWER');
      setActiveTab('categories');
    }
  }, [open, vault]);

  // ==================== QUERIES ====================

  // Categorias
  const { data: categories = [], isLoading: loadingCategories } = useQuery<PasswordCategoryItem[]>({
    queryKey: ['password-categories', vaultId],
    queryFn: async () => {
      const res = await api.get(`/password-vaults/${vaultId}/categories`);
      return res.data;
    },
    enabled: open && Boolean(vaultId),
  });

  // Membros
  const { data: members = [], isLoading: loadingMembers } = useQuery<PasswordVaultMember[]>({
    queryKey: ['password-vault-members', vaultId],
    queryFn: async () => {
      const res = await api.get(`/password-vaults/${vaultId}/members`);
      return res.data;
    },
    enabled: open && Boolean(vaultId) && isManager,
  });

  // Candidatos
  const { data: candidates = [], isLoading: loadingCandidates } = useQuery<VaultCandidate[]>({
    queryKey: ['password-vault-candidates', vaultId],
    queryFn: async () => {
      const res = await api.get(`/password-vaults/${vaultId}/candidates`);
      return res.data;
    },
    enabled: open && Boolean(vaultId) && isManager,
  });

  const activeManagersCount = useMemo(
    () => members.filter((m) => m.role === 'MANAGER' && m.user.status !== 'INACTIVE').length,
    [members]
  );

  // Invalidações
  const invalidateVaultData = () => {
    if (vaultId) {
      queryClient.invalidateQueries({ queryKey: ['password-categories', vaultId] });
      queryClient.invalidateQueries({ queryKey: ['password-vault-members', vaultId] });
      queryClient.invalidateQueries({ queryKey: ['password-vault-candidates', vaultId] });
      queryClient.invalidateQueries({ queryKey: ['passwords', vaultId] });
    }
    queryClient.invalidateQueries({ queryKey: ['password-vaults', 'mine'] });
    queryClient.invalidateQueries({ queryKey: ['password-vaults', 'admin'] });
  };

  // ==================== MUTATIONS (CATEGORIAS) ====================

  const createCategoryMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await api.post(`/password-vaults/${vaultId}/categories`, { name });
      return res.data;
    },
    onSuccess: () => {
      invalidateVaultData();
      setNewCategoryName('');
      toast.success('Categoria criada com sucesso.');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || 'Erro ao criar categoria.');
    },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const res = await api.put(`/password-vaults/${vaultId}/categories/${id}`, { name });
      return res.data;
    },
    onSuccess: () => {
      invalidateVaultData();
      setEditingCategoryId(null);
      toast.success('Categoria renomeada.');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || 'Erro ao renomear categoria.');
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/password-vaults/${vaultId}/categories/${id}`);
    },
    onSuccess: () => {
      invalidateVaultData();
      setCategoryToDelete(null);
      toast.success('Categoria removida.');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || 'Erro ao excluir categoria.');
      setCategoryToDelete(null);
    },
  });

  // ==================== MUTATIONS (MEMBROS) ====================

  const addMemberMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post(`/password-vaults/${vaultId}/members`, {
        userId: selectedUserId,
        role: selectedRole,
      });
      return res.data;
    },
    onSuccess: () => {
      invalidateVaultData();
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
      invalidateVaultData();
      toast.success('Papel do membro atualizado.');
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
      invalidateVaultData();
      setMemberToRemove(null);
      toast.success('Membro removido do cofre.');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || 'Erro ao remover membro.');
      setMemberToRemove(null);
    },
  });

  // ==================== MUTATIONS (EDITAR COFRE) ====================

  const updateVaultMutation = useMutation({
    mutationFn: async () => {
      const trimmedName = editName.trim();
      const trimmedDesc = editDescription.trim();
      const res = await api.put(`/password-vaults/${vaultId}`, {
        name: trimmedName,
        description: trimmedDesc || null,
      });
      return res.data;
    },
    onSuccess: () => {
      invalidateVaultData();
      toast.success('Cofre atualizado com sucesso.');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || 'Erro ao atualizar cofre.');
    },
  });

  // ==================== HANDLERS ====================

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    createCategoryMutation.mutate(trimmed);
  };

  const handleUpdateCategory = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    const trimmed = editCategoryValue.trim();
    if (!trimmed) return;
    updateCategoryMutation.mutate({ id, name: trimmed });
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) {
      toast.error('Selecione um colaborador para adicionar.');
      return;
    }
    addMemberMutation.mutate();
  };

  const handleSaveVault = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = editName.trim();
    if (trimmed.length < 2) {
      toast.error('O nome do cofre deve ter no mínimo 2 caracteres.');
      return;
    }
    updateVaultMutation.mutate();
  };

  // Tabs de navegação
  const tabs = [
    {
      id: 'categories' as const,
      label: 'Categorias',
      icon: <Tags className="w-4 h-4" />,
    },
    ...(isManager
      ? [
          {
            id: 'members' as const,
            label: `Membros (${members.length || vault?._count?.members || 0})`,
            icon: <Users className="w-4 h-4" />,
          },
          {
            id: 'edit' as const,
            label: 'Editar Cofre',
            icon: <Settings2 className="w-4 h-4" />,
          },
        ]
      : []),
  ];

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[620px] max-h-[90vh] flex flex-col p-6">
          <DialogHeader className="pb-3 border-b border-border/60">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                <FolderKey className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-base font-semibold truncate">
                  Gerenciar Cofre: {vault?.name}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground truncate">
                  Categorias, membros autorizados e configurações do cofre.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {/* Abas */}
          <div className="pt-2">
            <AnimatedTabs
              variant="underline"
              layoutId="vault-manage-tabs"
              activeTab={activeTab}
              onChange={(tab) => setActiveTab(tab as any)}
              tabs={tabs}
            />
          </div>

          {/* Conteúdo das Abas */}
          <div className="flex-1 overflow-y-auto py-3">
            {/* ABA 1: CATEGORIAS */}
            {activeTab === 'categories' && (
              <div className="space-y-3">
                {canCreateOrEdit && (
                  <form onSubmit={handleCreateCategory} className="flex gap-2">
                    <Input
                      placeholder="Nova categoria..."
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      maxLength={80}
                      className="bg-background flex-1 h-9 text-xs"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      className="h-9 shrink-0 text-xs"
                      disabled={!newCategoryName.trim() || createCategoryMutation.isPending}
                    >
                      {createCategoryMutation.isPending ? (
                        <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                      ) : (
                        <Plus className="w-3.5 h-3.5 mr-1.5" />
                      )}
                      Adicionar
                    </Button>
                  </form>
                )}

                <div className="border border-border rounded-lg bg-background overflow-hidden">
                  <div className="max-h-[300px] overflow-y-auto divide-y divide-border">
                    {loadingCategories ? (
                      <div className="p-8 flex items-center justify-center text-xs text-muted-foreground gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" /> Carregando categorias...
                      </div>
                    ) : categories.length === 0 ? (
                      <div className="p-8 text-center text-xs text-muted-foreground">
                        Nenhuma categoria cadastrada neste cofre.
                      </div>
                    ) : (
                      categories.map((cat) => {
                        const pwdCount = cat._count?.passwords ?? 0;
                        return (
                          <div
                            key={cat.id}
                            className="px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-muted/40 transition-colors"
                          >
                            {editingCategoryId === cat.id ? (
                              <form
                                onSubmit={(e) => handleUpdateCategory(e, cat.id)}
                                className="flex items-center gap-2 w-full"
                              >
                                <Input
                                  autoFocus
                                  value={editCategoryValue}
                                  onChange={(e) => setEditCategoryValue(e.target.value)}
                                  maxLength={80}
                                  className="h-8 text-xs bg-background flex-1"
                                />
                                <Button
                                  type="submit"
                                  size="sm"
                                  className="h-8 text-xs"
                                  disabled={!editCategoryValue.trim() || updateCategoryMutation.isPending}
                                >
                                  Salvar
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  className="h-8 text-xs"
                                  onClick={() => setEditingCategoryId(null)}
                                >
                                  Cancelar
                                </Button>
                              </form>
                            ) : (
                              <>
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="text-xs font-medium text-foreground truncate">
                                    {cat.name}
                                  </span>
                                  <Badge variant="outline" className="text-[10px] tabular-nums shrink-0">
                                    {pwdCount} {pwdCount === 1 ? 'senha' : 'senhas'}
                                  </Badge>
                                </div>

                                {canCreateOrEdit && (
                                  <div className="flex items-center gap-1 shrink-0">
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                      onClick={() => {
                                        setEditingCategoryId(cat.id);
                                        setEditCategoryValue(cat.name);
                                      }}
                                      title="Renomear categoria"
                                    >
                                      <Edit className="w-3.5 h-3.5" />
                                    </Button>

                                    {isManager && (
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10"
                                        disabled={pwdCount > 0 || deleteCategoryMutation.isPending}
                                        title={
                                          pwdCount > 0
                                            ? 'Remova as senhas desta categoria antes de excluí-la'
                                            : 'Excluir categoria'
                                        }
                                        onClick={() => setCategoryToDelete(cat)}
                                      >
                                        <Trash className="w-3.5 h-3.5" />
                                      </Button>
                                    )}
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ABA 2: MEMBROS (apenas gerente) */}
            {activeTab === 'members' && isManager && (
              <div className="space-y-3">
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
                    <SelectTrigger className="w-full sm:w-[140px] bg-background h-9 text-xs">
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
                    className="h-9 shrink-0 text-xs"
                    disabled={!selectedUserId || addMemberMutation.isPending}
                  >
                    {addMemberMutation.isPending ? (
                      <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    ) : (
                      <UserPlus className="w-3.5 h-3.5 mr-1.5" />
                    )}
                    Adicionar
                  </Button>
                </form>

                <div className="border border-border rounded-lg bg-background overflow-hidden">
                  <div className="max-h-[300px] overflow-y-auto divide-y divide-border">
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
                                <AvatarFallback className={`${getAvatarColor(member.user.name)} text-white text-[11px]`}>
                                  {member.user.name.slice(0, 2).toUpperCase()}
                                </AvatarFallback>
                              </Avatar>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xs font-medium text-foreground truncate">
                                    {member.user.name}
                                  </span>
                                  {isSelf && (
                                    <Badge variant="outline" className="text-[10px] py-0 px-1.5">
                                      Você
                                    </Badge>
                                  )}
                                  {member.user.status === 'INACTIVE' && (
                                    <Badge variant="destructive" className="text-[10px] py-0 px-1.5">
                                      Inativo
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-[11px] text-muted-foreground truncate">
                                  {member.user.department?.name || member.user.email}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <Select
                                value={member.role}
                                onValueChange={(val) =>
                                  updateRoleMutation.mutate({
                                    userId: member.user.id,
                                    role: val as VaultRole,
                                  })
                                }
                                disabled={
                                  updateRoleMutation.isPending ||
                                  (isSoleManager && member.role === 'MANAGER')
                                }
                              >
                                <SelectTrigger className="w-[120px] h-8 text-xs bg-background">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="VIEWER" className="text-xs">Visualizador</SelectItem>
                                  <SelectItem value="EDITOR" className="text-xs">Editor</SelectItem>
                                  <SelectItem value="MANAGER" className="text-xs">Gerente</SelectItem>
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
                                    ? 'O cofre deve possuir pelo menos um gerente ativo'
                                    : 'Remover membro do cofre'
                                }
                                onClick={() => setMemberToRemove(member)}
                              >
                                <Trash className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ABA 3: EDITAR COFRE (apenas gerente) */}
            {activeTab === 'edit' && isManager && (
              <form onSubmit={handleSaveVault} className="space-y-4 pt-1">
                <div className="grid gap-2">
                  <Label htmlFor="vault-manage-name" className="text-xs font-medium">
                    Nome do Cofre <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="vault-manage-name"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Ex: Cofre Financeiro, Infra TI"
                    maxLength={80}
                    className="h-9 text-xs"
                    required
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="vault-manage-desc" className="text-xs font-medium">
                    Descrição
                  </Label>
                  <Textarea
                    id="vault-manage-desc"
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    placeholder="Finalidade ou escopo do cofre (opcional)"
                    rows={3}
                    maxLength={250}
                    className="text-xs resize-none"
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <Button
                    type="submit"
                    size="sm"
                    className="h-9 text-xs gap-1.5"
                    disabled={updateVaultMutation.isPending || editName.trim().length < 2}
                  >
                    {updateVaultMutation.isPending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    Salvar Alterações
                  </Button>
                </div>
              </form>
            )}
          </div>

          <DialogFooter className="gap-3 pt-3 border-t mt-auto flex flex-row justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 text-xs"
              onClick={() => onOpenChange(false)}
            >
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmar Exclusão de Categoria */}
      <ConfirmDialog
        open={Boolean(categoryToDelete)}
        onOpenChange={(isOpen) => !isOpen && setCategoryToDelete(null)}
        title="Excluir Categoria"
        description={`Tem certeza que deseja excluir a categoria "${categoryToDelete?.name}"? Esta ação não pode ser desfeita.`}
        confirmText="Excluir"
        onConfirm={() => {
          if (categoryToDelete) {
            deleteCategoryMutation.mutate(categoryToDelete.id);
          }
        }}
      />

      {/* Confirmar Remoção de Membro */}
      <ConfirmDialog
        open={Boolean(memberToRemove)}
        onOpenChange={(isOpen) => !isOpen && setMemberToRemove(null)}
        title="Remover Membro"
        description={`Remover "${memberToRemove?.user.name}" (${ROLE_LABELS[memberToRemove?.role || 'VIEWER']}) deste cofre? Ele perderá imediatamente o acesso a todas as senhas armazenadas.`}
        confirmText="Remover"
        onConfirm={() => {
          if (memberToRemove) {
            removeMemberMutation.mutate(memberToRemove.user.id);
          }
        }}
      />
    </>
  );
}
