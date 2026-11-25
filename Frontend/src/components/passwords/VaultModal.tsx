import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock, Users, Loader2, Search } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAuth } from '@/store/useAuth';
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
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type {
  AdminPasswordVault,
  Department,
  PasswordVault,
  VaultCandidate,
} from '@/types';
import { cn, getAvatarColor, getAvatarUrl } from '@/lib/utils';

interface VaultModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vaultToEdit?: PasswordVault | AdminPasswordVault | null;
  isSystemAdmin: boolean;
  userDepartment?: { id: string; name: string } | null;
  onSuccess?: (vault?: any) => void;
}

export function VaultModal({
  open,
  onOpenChange,
  vaultToEdit,
  isSystemAdmin,
  userDepartment,
  onSuccess,
}: VaultModalProps) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isEditing = Boolean(vaultToEdit);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isShared, setIsShared] = useState(false);
  const [allDepartments, setAllDepartments] = useState(false);
  const [departmentId, setDepartmentId] = useState('');
  const [allowedDepartmentIds, setAllowedDepartmentIds] = useState<string[]>([]);
  const [managerIds, setManagerIds] = useState<string[]>([]);
  const [candidateSearch, setCandidateSearch] = useState('');

  useEffect(() => {
    if (!open) return;
    if (vaultToEdit) {
      setName(vaultToEdit.name || '');
      setDescription(vaultToEdit.description || '');
      setIsShared(Boolean(vaultToEdit.isShared));
      setAllDepartments(Boolean(vaultToEdit.allDepartments));
      setDepartmentId(vaultToEdit.departmentId || vaultToEdit.department?.id || '');
      setAllowedDepartmentIds(
        (vaultToEdit.allowedDepartments || []).map((d) => d.id)
      );
      setManagerIds([]);
    } else {
      setName('');
      setDescription('');
      setIsShared(false);
      setAllDepartments(false);
      setDepartmentId(userDepartment?.id || '');
      setAllowedDepartmentIds([]);
      setManagerIds([]);
    }
    setCandidateSearch('');
  }, [open, vaultToEdit, userDepartment?.id]);

  const { data: departments = [] } = useQuery<Department[]>({
    queryKey: ['departments'],
    queryFn: async () => {
      const res = await api.get('/departments');
      return res.data;
    },
    enabled: open && isSystemAdmin,
  });

  const candidateDeptParam = useMemo(() => {
    if (isEditing) return null;
    if (!isSystemAdmin) {
      return userDepartment?.id ? [userDepartment.id] : [];
    }
    if (!isShared) {
      return departmentId ? [departmentId] : [];
    }
    if (allDepartments) {
      return 'ALL' as const;
    }
    return allowedDepartmentIds;
  }, [isSystemAdmin, isEditing, isShared, departmentId, allDepartments, allowedDepartmentIds, userDepartment?.id]);

  const shouldFetchCandidates =
    open &&
    !isEditing &&
    (candidateDeptParam === 'ALL' ||
      (Array.isArray(candidateDeptParam) && candidateDeptParam.length > 0));

  const { data: candidates = [], isLoading: loadingCandidates } = useQuery<VaultCandidate[]>({
    queryKey: ['password-vault-admin-candidates', candidateDeptParam],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (Array.isArray(candidateDeptParam) && candidateDeptParam.length > 0) {
        params.set('departmentIds', candidateDeptParam.join(','));
      }
      const queryStr = params.toString();
      const res = await api.get(`/password-vaults/admin/candidates${queryStr ? `?${queryStr}` : ''}`);
      return res.data;
    },
    enabled: shouldFetchCandidates,
  });

  // Remove gerentes selecionados que saíram do escopo permitido
  useEffect(() => {
    if (!open || isEditing) return;
    if (!shouldFetchCandidates) {
      if (managerIds.length > 0) setManagerIds([]);
      return;
    }
    if (!loadingCandidates) {
      const validIds = new Set(candidates.map((c) => c.id));
      setManagerIds((prev) => prev.filter((id) => validIds.has(id)));
    }
  }, [open, isEditing, shouldFetchCandidates, loadingCandidates, candidates]);

  const filteredCandidates = useMemo(() => {
    const q = candidateSearch.trim().toLowerCase();
    if (!q) return candidates;
    return candidates.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.department?.name || '').toLowerCase().includes(q)
    );
  }, [candidates, candidateSearch]);

  const toggleAllowedDepartment = (deptId: string) => {
    setAllowedDepartmentIds((prev) =>
      prev.includes(deptId) ? prev.filter((id) => id !== deptId) : [...prev, deptId]
    );
  };

  const toggleManager = (userId: string) => {
    setManagerIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const trimmedName = name.trim();
      const trimmedDesc = description.trim();

      if (isEditing && vaultToEdit) {
        const payload: Record<string, any> = {
          name: trimmedName,
          description: trimmedDesc || null,
        };
        if (isSystemAdmin && vaultToEdit.isShared) {
          payload.allDepartments = allDepartments;
          payload.allowedDepartmentIds = allDepartments ? [] : allowedDepartmentIds;
        }
        const res = await api.put(`/password-vaults/${vaultToEdit.id}`, payload);
        return res.data;
      }

      const payload: Record<string, any> = {
        name: trimmedName,
        description: trimmedDesc || null,
      };

      if (isSystemAdmin) {
        payload.isShared = isShared;
        if (!isShared) {
          payload.departmentId = departmentId;
        } else {
          payload.allDepartments = allDepartments;
          if (!allDepartments) {
            payload.allowedDepartmentIds = allowedDepartmentIds;
          }
        }
        payload.managerIds = managerIds;
      } else {
        payload.isShared = false;
        if (userDepartment?.id) {
          payload.departmentId = userDepartment.id;
        }
        payload.managerIds = managerIds;
      }

      const res = await api.post('/password-vaults', payload);
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['password-vaults', 'mine'] });
      queryClient.invalidateQueries({ queryKey: ['password-vaults', 'admin'] });
      toast.success(isEditing ? 'Cofre atualizado com sucesso!' : 'Cofre criado com sucesso!');
      onSuccess?.(data);
      onOpenChange(false);
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || 'Erro ao salvar cofre.');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      toast.error('O nome do cofre deve ter pelo menos 2 caracteres.');
      return;
    }

    if (!isEditing && isSystemAdmin) {
      if (!isShared && !departmentId) {
        toast.error('Selecione o setor proprietário do cofre.');
        return;
      }
      if (isShared && !allDepartments && allowedDepartmentIds.length === 0) {
        toast.error('Selecione ao menos um setor permitido ou marque todos os setores.');
        return;
      }
      if (managerIds.length === 0) {
        toast.error('Selecione pelo menos um gerente inicial para o cofre.');
        return;
      }
    }

    if (isEditing && isSystemAdmin && vaultToEdit?.isShared) {
      if (!allDepartments && allowedDepartmentIds.length === 0) {
        toast.error('Selecione ao menos um setor permitido ou marque todos os setores.');
        return;
      }
    }

    saveMutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px]">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{isEditing ? 'Editar Cofre' : 'Novo Cofre de Senhas'}</DialogTitle>
            <DialogDescription className="sr-only">
              Formulário para cadastro ou edição de cofre de credenciais.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 max-h-[65vh] overflow-y-auto px-0.5">
            <div className="grid gap-2">
              <Label htmlFor="vault-name">
                Nome do Cofre <span className="text-destructive">*</span>
              </Label>
              <Input
                id="vault-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Cofre Financeiro, Infraestrutura Crítica"
                maxLength={80}
                required
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="vault-description">Descrição</Label>
              <Textarea
                id="vault-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Finalidade ou escopo do cofre (opcional)"
                rows={2}
                maxLength={250}
              />
            </div>

            {!isEditing && isSystemAdmin && (
              <div className="grid gap-2">
                <Label>Tipo de Cofre</Label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIsShared(false)}
                    className={cn(
                      'flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-colors',
                      !isShared
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-muted/50 border-border text-foreground hover:bg-muted'
                    )}
                  >
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>Setorial</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsShared(true)}
                    className={cn(
                      'flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-colors',
                      isShared
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-muted/50 border-border text-foreground hover:bg-muted'
                    )}
                  >
                    <Users className="w-4 h-4 shrink-0" />
                    <span>Compartilhado</span>
                  </button>
                </div>
              </div>
            )}

            {!isEditing && !isSystemAdmin && (
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border border-border">
                <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <Lock className="w-4 h-4 text-primary shrink-0" />
                  <span>Cofre Setorial</span>
                </div>
                <Badge variant="outline">
                  {userDepartment?.name || 'Meu Setor'}
                </Badge>
              </div>
            )}

            {/* Escopo Setorial (Admin criando cofre setorial) */}
            {!isEditing && isSystemAdmin && !isShared && (
              <div className="grid gap-2">
                <Label htmlFor="vault-dept">
                  Setor Proprietário <span className="text-destructive">*</span>
                </Label>
                <Select value={departmentId} onValueChange={setDepartmentId}>
                  <SelectTrigger id="vault-dept" className="bg-background">
                    <SelectValue placeholder="Selecione o setor" />
                  </SelectTrigger>
                  <SelectContent>
                    {departments.map((dept) => (
                      <SelectItem key={dept.id} value={dept.id}>
                        {dept.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Escopo Compartilhado (Admin criando ou editando cofre compartilhado) */}
            {isSystemAdmin && ((isEditing && vaultToEdit?.isShared) || (!isEditing && isShared)) && (
              <div className="space-y-3 p-3 rounded-lg bg-muted/50 border border-border">
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="vault-all-depts" className="text-sm font-semibold text-foreground cursor-pointer">
                    Liberar para todos os setores
                  </Label>
                  <Switch
                    id="vault-all-depts"
                    checked={allDepartments}
                    onCheckedChange={setAllDepartments}
                  />
                </div>

                {!allDepartments && (
                  <div className="space-y-2 pt-2 border-t border-border">
                    <Label className="text-xs text-muted-foreground">
                      Setores Permitidos <span className="text-destructive">*</span>
                    </Label>
                    {departments.length === 0 ? (
                      <p className="text-xs text-muted-foreground">Nenhum setor cadastrado.</p>
                    ) : (
                      <div className="grid grid-cols-2 gap-2 max-h-36 overflow-y-auto pr-1">
                        {departments.map((dept) => {
                          const checked = allowedDepartmentIds.includes(dept.id);
                          return (
                            <label
                              key={dept.id}
                              className={cn(
                                'flex items-center gap-2 p-2 rounded-md border text-xs cursor-pointer transition-colors',
                                checked
                                  ? 'bg-primary/10 border-primary/40 text-foreground font-medium'
                                  : 'bg-background border-border text-muted-foreground hover:text-foreground'
                              )}
                            >
                              <Checkbox
                                checked={checked}
                                onCheckedChange={() => toggleAllowedDepartment(dept.id)}
                              />
                              <span className="truncate">{dept.name}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Gerentes Iniciais (Admin criando cofre) */}
            {!isEditing && isSystemAdmin && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>
                    Gerentes Iniciais <span className="text-destructive">*</span>
                  </Label>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {managerIds.length} selecionado(s)
                  </span>
                </div>

                {!shouldFetchCandidates ? (
                  <div className="p-3 rounded-lg border border-dashed border-border text-xs text-muted-foreground text-center">
                    Selecione o setor para listar os colaboradores elegíveis.
                  </div>
                ) : (
                  <div className="border border-border rounded-lg bg-background overflow-hidden">
                    <div className="p-2 border-b border-border relative">
                      <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-4 top-1/2 -translate-y-1/2" />
                      <Input
                        value={candidateSearch}
                        onChange={(e) => setCandidateSearch(e.target.value)}
                        placeholder="Filtrar colaboradores elegíveis..."
                        className="h-8 pl-7 text-xs"
                      />
                    </div>
                    <div className="max-h-44 overflow-y-auto divide-y divide-border">
                      {loadingCandidates ? (
                        <div className="p-4 flex items-center justify-center text-xs text-muted-foreground gap-2">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Carregando colaboradores...
                        </div>
                      ) : filteredCandidates.length === 0 ? (
                        <div className="p-4 text-center text-xs text-muted-foreground">
                          Nenhum colaborador ativo com permissão de senhas neste escopo.
                        </div>
                      ) : (
                        filteredCandidates.map((cand) => {
                          const checked = managerIds.includes(cand.id);
                          return (
                            <label
                              key={cand.id}
                              className="flex items-center justify-between gap-2 px-3 py-2 cursor-pointer hover:bg-muted/50 transition-colors"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <Checkbox
                                  checked={checked}
                                  onCheckedChange={() => toggleManager(cand.id)}
                                />
                                <Avatar className="h-7 w-7 shrink-0">
                                  <AvatarImage src={getAvatarUrl(cand.avatar)} alt={cand.name} />
                                  <AvatarFallback className={`${getAvatarColor(cand.name)} text-white text-xs`}>
                                    {cand.name.slice(0, 2).toUpperCase()}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="min-w-0">
                                  <div className="text-xs font-medium text-foreground truncate">
                                    {cand.name}
                                  </div>
                                  <div className="text-[11px] text-muted-foreground truncate">
                                    {cand.email}
                                  </div>
                                </div>
                              </div>
                              {cand.department?.name && (
                                <Badge variant="outline" className="text-[11px] shrink-0">
                                  {cand.department.name}
                                </Badge>
                              )}
                            </label>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Setor e Gerentes (Usuário comum criando cofre) */}
            {!isEditing && !isSystemAdmin && (
              <div className="space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Gerentes do Cofre</Label>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {1 + managerIds.length} selecionado(s)
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg border border-border bg-muted/40 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Avatar className="h-7 w-7 shrink-0">
                        <AvatarImage src={getAvatarUrl(user?.avatar)} alt={user?.name} />
                        <AvatarFallback className={`${getAvatarColor(user?.name || '')} text-white text-xs`}>
                          {(user?.name || 'V').slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <div className="text-xs font-medium text-foreground">{user?.name || 'Você'}</div>
                        <div className="text-[10px] text-muted-foreground">
                          {userDepartment?.name || 'Seu setor'}
                        </div>
                      </div>
                    </div>
                    <Badge variant="secondary" className="text-[10px]">
                      Gerente Principal
                    </Badge>
                  </div>

                  {shouldFetchCandidates && (
                    <div className="border border-border rounded-lg bg-background overflow-hidden">
                      <div className="p-2 border-b border-border relative">
                        <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-4 top-1/2 -translate-y-1/2" />
                        <Input
                          value={candidateSearch}
                          onChange={(e) => setCandidateSearch(e.target.value)}
                          placeholder="Adicionar outros gerentes do seu setor..."
                          className="h-8 pl-7 text-xs"
                        />
                      </div>
                      <div className="max-h-40 overflow-y-auto divide-y divide-border">
                        {loadingCandidates ? (
                          <div className="p-4 flex items-center justify-center text-xs text-muted-foreground gap-2">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Carregando colaboradores...
                          </div>
                        ) : filteredCandidates.length === 0 ? (
                          <div className="p-4 text-center text-xs text-muted-foreground">
                            Nenhum outro colaborador elegível no seu setor.
                          </div>
                        ) : (
                          filteredCandidates.map((cand) => {
                            const checked = managerIds.includes(cand.id);
                            return (
                              <label
                                key={cand.id}
                                className="flex items-center justify-between gap-2 px-3 py-2 cursor-pointer hover:bg-muted/50 transition-colors"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <Checkbox
                                    checked={checked}
                                    onCheckedChange={() => toggleManager(cand.id)}
                                  />
                                  <Avatar className="h-7 w-7 shrink-0">
                                    <AvatarImage src={getAvatarUrl(cand.avatar)} alt={cand.name} />
                                    <AvatarFallback className={`${getAvatarColor(cand.name)} text-white text-xs`}>
                                      {cand.name.slice(0, 2).toUpperCase()}
                                    </AvatarFallback>
                                  </Avatar>
                                  <div className="min-w-0">
                                    <div className="text-xs font-medium text-foreground truncate">
                                      {cand.name}
                                    </div>
                                    <div className="text-[11px] text-muted-foreground truncate">
                                      {cand.email}
                                    </div>
                                  </div>
                                </div>
                              </label>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="gap-3 pt-4 border-t mt-2 flex flex-row justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saveMutation.isPending}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
