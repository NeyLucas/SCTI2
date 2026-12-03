import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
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

interface LocalCategoryItem extends PasswordCategoryItem {
  isNew?: boolean;
}

interface LocalMemberItem {
  id: string;
  vaultId: string;
  userId: string;
  role: VaultRole;
  createdAt?: string;
  updatedAt?: string;
  isNew?: boolean;
  user: {
    id: string;
    name: string;
    email: string;
    avatar?: string | null;
    status?: 'ACTIVE' | 'INACTIVE';
    department?: { id: string; name: string } | null;
  };
}

interface VaultManageModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vault: PasswordVault | null;
  currentUserId?: string;
  isManager: boolean;
  canCreateOrEdit: boolean;
  canEditVault?: boolean;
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
  canEditVault = false,
}: VaultManageModalProps) {
  const queryClient = useQueryClient();
  const vaultId = vault?.id;

  const [activeTab, setActiveTab] = useState<'categories' | 'members' | 'edit'>('categories');
  const [isSaving, setIsSaving] = useState(false);

  // Estados locais (edição em memória / rascunho)
  const [localCategories, setLocalCategories] = useState<LocalCategoryItem[]>([]);
  const [localMembers, setLocalMembers] = useState<LocalMemberItem[]>([]);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');

  // Estados de formulário da aba Categorias
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editCategoryValue, setEditCategoryValue] = useState('');
  const [categoryToDelete, setCategoryToDelete] = useState<LocalCategoryItem | null>(null);

  // Estados de formulário da aba Membros
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedRole, setSelectedRole] = useState<VaultRole>('VIEWER');
  const [memberToRemove, setMemberToRemove] = useState<LocalMemberItem | null>(null);

  // ==================== QUERIES DO SERVIDOR ====================

  // Categorias do cofre
  const { data: serverCategories = [], isLoading: loadingCategories } = useQuery<PasswordCategoryItem[]>({
    queryKey: ['password-categories', vaultId],
    queryFn: async () => {
      const res = await api.get(`/password-vaults/${vaultId}/categories`);
      return res.data;
    },
    enabled: open && Boolean(vaultId),
  });

  // Membros do cofre
  const { data: serverMembers = [], isLoading: loadingMembers } = useQuery<PasswordVaultMember[]>({
    queryKey: ['password-vault-members', vaultId],
    queryFn: async () => {
      const res = await api.get(`/password-vaults/${vaultId}/members`);
      return res.data;
    },
    enabled: open && Boolean(vaultId) && isManager,
  });

  // Candidatos elegíveis a membros
  const { data: candidates = [], isLoading: loadingCandidates } = useQuery<VaultCandidate[]>({
    queryKey: ['password-vault-candidates', vaultId],
    queryFn: async () => {
      const res = await api.get(`/password-vaults/${vaultId}/candidates`);
      return res.data;
    },
    enabled: open && Boolean(vaultId) && isManager,
  });

  // Sincronizar dados locais quando o modal abre ou os dados do servidor chegam
  useEffect(() => {
    if (open && vault) {
      setEditName(vault.name || '');
      setEditDescription(vault.description || '');
      setNewCategoryName('');
      setEditingCategoryId(null);
      setSelectedUserId('');
      setSelectedRole('VIEWER');
      setActiveTab(isManager ? 'members' : 'categories');
    }
  }, [open, vault, isManager]);

  useEffect(() => {
    if (open) {
      setLocalCategories(serverCategories);
    }
  }, [open, serverCategories]);

  useEffect(() => {
    if (open) {
      setLocalMembers(serverMembers);
    }
  }, [open, serverMembers]);

  // Candidatos disponíveis (aqueles que ainda não estão em localMembers)
  const availableCandidates = useMemo(() => {
    const memberUserIds = new Set(localMembers.map((m) => m.user.id));
    return candidates.filter((c) => !memberUserIds.has(c.id));
  }, [candidates, localMembers]);

  // Quantidade de gerentes ativos no estado local
  const activeManagersCount = useMemo(
    () => localMembers.filter((m) => m.role === 'MANAGER' && m.user.status !== 'INACTIVE').length,
    [localMembers]
  );

  // Detectar se há mudanças locais em relação ao servidor
  const hasChanges = useMemo(() => {
    if (!vault) return false;

    // 1. Mudança de nome ou descrição do cofre
    if (isManager && canEditVault) {
      const nameChanged = editName.trim() !== (vault.name || '').trim();
      const descChanged = (editDescription.trim() || '') !== (vault.description || '').trim();
      if (nameChanged || descChanged) return true;
    }

    // 2. Mudança em categorias
    const addedCats = localCategories.some((c) => c.isNew);
    const deletedCats = serverCategories.some((sc) => !localCategories.some((lc) => lc.id === sc.id));
    const renamedCats = localCategories.some((lc) => {
      const orig = serverCategories.find((sc) => sc.id === lc.id);
      return orig && orig.name.trim() !== lc.name.trim();
    });
    if (addedCats || deletedCats || renamedCats) return true;

    // 3. Mudança em membros (comparação real por user.id contra serverMembers)
    if (isManager) {
      const addedMems = localMembers.some(
        (lm) => !serverMembers.some((sm) => sm.user.id === lm.user.id)
      );
      const deletedMems = serverMembers.some(
        (sm) => !localMembers.some((lm) => lm.user.id === sm.user.id)
      );
      const roleChangedMems = localMembers.some((lm) => {
        const orig = serverMembers.find((sm) => sm.user.id === lm.user.id);
        return Boolean(orig && orig.role !== lm.role);
      });
      if (addedMems || deletedMems || roleChangedMems) return true;
    }

    return false;
  }, [
    vault,
    isManager,
    canEditVault,
    editName,
    editDescription,
    localCategories,
    serverCategories,
    localMembers,
    serverMembers,
  ]);

  // ==================== AÇÕES LOCAIS (SEM EFEITO IMEDIATO NO BANCO) ====================

  // Adicionar Categoria local
  const handleAddCategoryLocal = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;

    const exists = localCategories.some(
      (c) => c.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      toast.error('Já existe uma categoria com este nome neste cofre.');
      return;
    }

    const tempCategory: LocalCategoryItem = {
      id: `temp-cat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: trimmed,
      vaultId: vaultId || '',
      isNew: true,
      _count: { passwords: 0 },
    };

    setLocalCategories((prev) => [...prev, tempCategory]);
    setNewCategoryName('');
  };

  // Renomear Categoria local
  const handleUpdateCategoryLocal = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    const trimmed = editCategoryValue.trim();
    if (!trimmed) return;

    const duplicate = localCategories.some(
      (c) => c.id !== id && c.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      toast.error('Já existe outra categoria com este nome.');
      return;
    }

    setLocalCategories((prev) =>
      prev.map((c) => (c.id === id ? { ...c, name: trimmed } : c))
    );
    setEditingCategoryId(null);
  };

  // Excluir Categoria local
  const handleDeleteCategoryLocal = (cat: LocalCategoryItem) => {
    const pwdCount = cat._count?.passwords ?? 0;
    if (pwdCount > 0) {
      toast.error('Remova as senhas desta categoria antes de excluí-la.');
      setCategoryToDelete(null);
      return;
    }

    setLocalCategories((prev) => prev.filter((c) => c.id !== cat.id));
    setCategoryToDelete(null);
  };

  // Adicionar Membro local
  const handleAddMemberLocal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) {
      toast.error('Selecione um colaborador para adicionar.');
      return;
    }

    const candidate = candidates.find((c) => c.id === selectedUserId);
    if (!candidate) return;

    const existingServerMember = serverMembers.find((sm) => sm.user.id === candidate.id);
    if (existingServerMember) {
      setLocalMembers((prev) => [
        ...prev,
        {
          ...existingServerMember,
          role: selectedRole,
          isNew: false,
        },
      ]);
      setSelectedUserId('');
      setSelectedRole('VIEWER');
      return;
    }

    const now = new Date().toISOString();
    const tempMember: LocalMemberItem = {
      id: `temp-mem-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      vaultId: vaultId || '',
      userId: candidate.id,
      role: selectedRole,
      createdAt: now,
      updatedAt: now,
      isNew: true,
      user: {
        id: candidate.id,
        name: candidate.name,
        email: candidate.email,
        avatar: candidate.avatar,
        status: 'ACTIVE',
        department: candidate.department,
      },
    };

    setLocalMembers((prev) => [...prev, tempMember]);
    setSelectedUserId('');
    setSelectedRole('VIEWER');
  };

  // Alterar papel do membro localmente
  const handleUpdateRoleLocal = (userId: string, newRole: VaultRole) => {
    const currentMember = localMembers.find((m) => m.user.id === userId);
    if (
      currentMember?.role === 'MANAGER' &&
      newRole !== 'MANAGER' &&
      activeManagersCount <= 1 &&
      currentMember.user.status !== 'INACTIVE'
    ) {
      toast.error('O cofre deve possuir pelo menos um gerente ativo.');
      return;
    }

    setLocalMembers((prev) =>
      prev.map((m) => (m.user.id === userId ? { ...m, role: newRole } : m))
    );
  };

  // Remover membro localmente
  const handleRemoveMemberLocal = (member: LocalMemberItem) => {
    if (
      member.role === 'MANAGER' &&
      activeManagersCount <= 1 &&
      member.user.status !== 'INACTIVE'
    ) {
      toast.error('O cofre deve possuir pelo menos um gerente ativo.');
      setMemberToRemove(null);
      return;
    }

    setLocalMembers((prev) => prev.filter((m) => m.user.id !== member.user.id));
    setMemberToRemove(null);
  };

  // ==================== SALVAMENTO EM LOTE (BOTÃO SALVAR) ====================

  const saveLockRef = React.useRef(false);

  const handleSaveAll = async () => {
    if (saveLockRef.current || isSaving) return;
    const trimmedName = editName.trim();
    const nameChanged = trimmedName !== (vault?.name || '').trim();
    const descChanged = (editDescription.trim() || '') !== (vault?.description || '').trim();
    const canSubmitVaultEdit = isManager && canEditVault && (nameChanged || descChanged);

    if (canSubmitVaultEdit && trimmedName.length < 2) {
      toast.error('O nome do cofre deve ter no mínimo 2 caracteres.');
      return;
    }

    if (!hasChanges) {
      toast.info('Nenhuma alteração para salvar.');
      onOpenChange(false);
      return;
    }

    saveLockRef.current = true;
    setIsSaving(true);
    let anyMutated = false;

    try {
      // 1. Dados cadastrais do cofre (exige permissão global passwords:edit + papel MANAGER)
      if (canSubmitVaultEdit) {
        await api.put(`/password-vaults/${vaultId}`, {
          name: trimmedName,
          description: editDescription.trim() || null,
        });
        anyMutated = true;
      }

      // 2. Categorias em ordem determinística (exclusões -> renomeações -> adições)
      const addedCategories = localCategories.filter((c) => c.isNew || c.id.startsWith('temp-cat-'));
      const deletedCategories = serverCategories.filter(
        (sc) => !localCategories.some((lc) => lc.id === sc.id)
      );
      const renamedCategories = localCategories.filter((lc) => {
        if (lc.isNew) return false;
        const orig = serverCategories.find((sc) => sc.id === lc.id);
        return orig && orig.name.trim() !== lc.name.trim();
      });

      for (const cat of deletedCategories) {
        await api.delete(`/password-vaults/${vaultId}/categories/${cat.id}`);
        anyMutated = true;
      }
      for (const cat of renamedCategories) {
        await api.put(`/password-vaults/${vaultId}/categories/${cat.id}`, { name: cat.name.trim() });
        anyMutated = true;
      }
      for (const cat of addedCategories) {
        await api.post(`/password-vaults/${vaultId}/categories`, { name: cat.name.trim() });
        anyMutated = true;
      }

      // 3. Membros em ordem determinística para preservar trava do último gerente ativo
      //    e permissões do próprio requisitante até o final do lote
      if (isManager) {
        const addedMembers = localMembers.filter(
          (lm) => !serverMembers.some((sm) => sm.user.id === lm.user.id)
        );
        const deletedMembers = serverMembers.filter(
          (sm) => !localMembers.some((lm) => lm.user.id === sm.user.id)
        );
        const roleChangedMembers = localMembers.filter((lm) => {
          const orig = serverMembers.find((sm) => sm.user.id === lm.user.id);
          return Boolean(orig && orig.role !== lm.role);
        });

        const promotionsToManager = roleChangedMembers.filter((m) => m.role === 'MANAGER');
        const otherRoleChanges = roleChangedMembers.filter(
          (m) => m.role !== 'MANAGER' && m.user.id !== currentUserId
        );
        const selfDemotion = roleChangedMembers.find(
          (m) => m.role !== 'MANAGER' && m.user.id === currentUserId
        );
        const otherDeletions = deletedMembers.filter((m) => m.user.id !== currentUserId);
        const selfDeletion = deletedMembers.find((m) => m.user.id === currentUserId);

        for (const mem of addedMembers) {
          await api.post(`/password-vaults/${vaultId}/members`, {
            userId: mem.user.id,
            role: mem.role,
          });
          anyMutated = true;
        }
        for (const mem of promotionsToManager) {
          await api.put(`/password-vaults/${vaultId}/members/${mem.user.id}`, { role: mem.role });
          anyMutated = true;
        }
        for (const mem of otherRoleChanges) {
          await api.put(`/password-vaults/${vaultId}/members/${mem.user.id}`, { role: mem.role });
          anyMutated = true;
        }
        for (const mem of otherDeletions) {
          await api.delete(`/password-vaults/${vaultId}/members/${mem.user.id}`);
          anyMutated = true;
        }
        if (selfDemotion) {
          await api.put(`/password-vaults/${vaultId}/members/${selfDemotion.user.id}`, {
            role: selfDemotion.role,
          });
          anyMutated = true;
        }
        if (selfDeletion) {
          await api.delete(`/password-vaults/${vaultId}/members/${selfDeletion.user.id}`);
          anyMutated = true;
        }
      }

      toast.success('Alterações salvas com sucesso!');
      onOpenChange(false);
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'Erro ao salvar alterações no cofre.');
    } finally {
      if (anyMutated) {
        if (vaultId) {
          queryClient.invalidateQueries({ queryKey: ['password-categories', vaultId] });
          queryClient.invalidateQueries({ queryKey: ['password-vault-members', vaultId] });
          queryClient.invalidateQueries({ queryKey: ['password-vault-candidates', vaultId] });
          queryClient.invalidateQueries({ queryKey: ['passwords', vaultId] });
        }
        queryClient.invalidateQueries({ queryKey: ['password-vaults', 'mine'] });
        queryClient.invalidateQueries({ queryKey: ['password-vaults', 'admin'] });
      }
      saveLockRef.current = false;
      setIsSaving(false);
    }
  };

  // Abas de navegação: "membros - categorias - editar cofre"
  const tabs = [
    ...(isManager
      ? [
          {
            id: 'members' as const,
            label: `Membros (${localMembers.length})`,
            icon: <Users className="w-4 h-4" />,
          },
        ]
      : []),
    {
      id: 'categories' as const,
      label: `Categorias (${localCategories.length})`,
      icon: <Tags className="w-4 h-4" />,
    },
    ...(isManager && canEditVault
      ? [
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
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (isSaving && !nextOpen) return;
          onOpenChange(nextOpen);
        }}
      >
        <DialogContent className="sm:max-w-[500px] max-h-[90vh] flex flex-col p-6">
          <DialogHeader className="pb-3 border-b border-border/60">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                <FolderKey className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-base font-semibold truncate">
                  Gerenciar Cofre: {vault?.name}
                </DialogTitle>
                <DialogDescription className="sr-only">
                  Gerencie membros, categorias e dados do cofre.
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
            {/* ABA 1: MEMBROS (apenas gerente) */}
            {activeTab === 'members' && isManager && (
              <div className="space-y-3">
                <form onSubmit={handleAddMemberLocal} className="flex flex-col sm:flex-row gap-2">
                  <Select
                    value={selectedUserId}
                    onValueChange={setSelectedUserId}
                    disabled={loadingCandidates || availableCandidates.length === 0}
                  >
                    <SelectTrigger className="flex-1 bg-background h-9 text-xs">
                      <SelectValue
                        placeholder={
                          loadingCandidates
                            ? 'Carregando elegíveis...'
                            : availableCandidates.length === 0
                            ? 'Nenhum colaborador elegível disponível'
                            : 'Selecionar colaborador...'
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {availableCandidates.map((cand) => (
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
                    disabled={!selectedUserId}
                  >
                    <UserPlus className="w-3.5 h-3.5 mr-1.5" />
                    Adicionar
                  </Button>
                </form>

                <div className="border border-border rounded-lg bg-background overflow-hidden">
                  <div className="max-h-[300px] overflow-y-auto divide-y divide-border">
                    {loadingMembers && localMembers.length === 0 ? (
                      <div className="p-8 flex items-center justify-center text-xs text-muted-foreground gap-2">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Carregando membros...
                      </div>
                    ) : localMembers.length === 0 ? (
                      <div className="p-8 text-center text-xs text-muted-foreground">
                        Nenhum membro cadastrado neste cofre.
                      </div>
                    ) : (
                      localMembers.map((member) => {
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
                                  {member.isNew && (
                                    <Badge variant="secondary" className="text-[9px] py-0 px-1.5">
                                      Novo
                                    </Badge>
                                  )}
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
                                  handleUpdateRoleLocal(member.user.id, val as VaultRole)
                                }
                                disabled={isSoleManager && member.role === 'MANAGER'}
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
                                disabled={isSoleManager}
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

            {/* ABA 2: CATEGORIAS */}
            {activeTab === 'categories' && (
              <div className="space-y-3">
                {canCreateOrEdit && (
                  <form onSubmit={handleAddCategoryLocal} className="flex gap-2">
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
                      disabled={!newCategoryName.trim()}
                    >
                      <Plus className="w-3.5 h-3.5 mr-1.5" />
                      Adicionar
                    </Button>
                  </form>
                )}

                <div className="border border-border rounded-lg bg-background overflow-hidden">
                  <div className="max-h-[300px] overflow-y-auto divide-y divide-border">
                    {loadingCategories && localCategories.length === 0 ? (
                      <div className="p-8 flex items-center justify-center text-xs text-muted-foreground gap-2">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Carregando categorias...
                      </div>
                    ) : localCategories.length === 0 ? (
                      <div className="p-8 text-center text-xs text-muted-foreground">
                        Nenhuma categoria cadastrada neste cofre.
                      </div>
                    ) : (
                      localCategories.map((cat) => {
                        const pwdCount = cat._count?.passwords ?? 0;
                        return (
                          <div
                            key={cat.id}
                            className="px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-muted/40 transition-colors"
                          >
                            {editingCategoryId === cat.id ? (
                              <form
                                onSubmit={(e) => handleUpdateCategoryLocal(e, cat.id)}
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
                                  disabled={!editCategoryValue.trim()}
                                >
                                  OK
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
                                  {cat.isNew && (
                                    <Badge variant="secondary" className="text-[9px] py-0 px-1.5">
                                      Novo
                                    </Badge>
                                  )}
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
                                        disabled={pwdCount > 0}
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

            {/* ABA 3: EDITAR COFRE (gerente com permissão passwords:edit) */}
            {activeTab === 'edit' && isManager && canEditVault && (
              <div className="space-y-4 pt-1">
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
              </div>
            )}
          </div>

          {/* Footer com Cancelar e Salvar Tudo */}
          <DialogFooter className="gap-2 pt-3 border-t mt-auto flex flex-row items-center justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 text-xs"
              onClick={() => onOpenChange(false)}
              disabled={isSaving}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-9 text-xs gap-1.5"
              onClick={handleSaveAll}
              loading={isSaving}
              loadingText="Salvando..."
            >
              <Save className="w-3.5 h-3.5" />
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmar Exclusão de Categoria */}
      <ConfirmDialog
        open={Boolean(categoryToDelete)}
        onOpenChange={(isOpen) => !isOpen && setCategoryToDelete(null)}
        title="Excluir Categoria"
        description={`Remover a categoria "${categoryToDelete?.name}" do cofre? A alteração será efetivada ao clicar em Salvar.`}
        confirmText="Remover"
        onConfirm={() => {
          if (categoryToDelete) {
            handleDeleteCategoryLocal(categoryToDelete);
          }
        }}
      />

      {/* Confirmar Remoção de Membro */}
      <ConfirmDialog
        open={Boolean(memberToRemove)}
        onOpenChange={(isOpen) => !isOpen && setMemberToRemove(null)}
        title="Remover Membro"
        description={`Remover "${memberToRemove?.user.name}" (${ROLE_LABELS[memberToRemove?.role || 'VIEWER']}) deste cofre? A alteração será efetivada ao clicar em Salvar.`}
        confirmText="Remover"
        onConfirm={() => {
          if (memberToRemove) {
            handleRemoveMemberLocal(memberToRemove);
          }
        }}
      />
    </>
  );
}
