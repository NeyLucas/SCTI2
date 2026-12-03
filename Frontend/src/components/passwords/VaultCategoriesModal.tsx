import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit, Loader2, Plus, Trash } from 'lucide-react';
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
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import type { PasswordCategoryItem, PasswordVault } from '@/types';

interface VaultCategoriesModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vault: PasswordVault | null;
  canManageDelete: boolean;
}

export function VaultCategoriesModal({
  open,
  onOpenChange,
  vault,
  canManageDelete,
}: VaultCategoriesModalProps) {
  const queryClient = useQueryClient();
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [categoryToDelete, setCategoryToDelete] = useState<PasswordCategoryItem | null>(null);

  const vaultId = vault?.id;

  const { data: categories = [], isLoading } = useQuery<PasswordCategoryItem[]>({
    queryKey: ['password-categories', vaultId],
    queryFn: async () => {
      const res = await api.get(`/password-vaults/${vaultId}/categories`);
      return res.data;
    },
    enabled: open && Boolean(vaultId),
  });

  const invalidateCategories = () => {
    if (vaultId) {
      queryClient.invalidateQueries({ queryKey: ['password-categories', vaultId] });
      queryClient.invalidateQueries({ queryKey: ['passwords', vaultId] });
    }
    queryClient.invalidateQueries({ queryKey: ['password-vaults', 'mine'] });
  };

  const createMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await api.post(`/password-vaults/${vaultId}/categories`, { name });
      return res.data;
    },
    onSuccess: () => {
      invalidateCategories();
      setNewName('');
      toast.success('Categoria criada.');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || 'Erro ao criar categoria.');
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const res = await api.put(`/password-vaults/${vaultId}/categories/${id}`, { name });
      return res.data;
    },
    onSuccess: () => {
      invalidateCategories();
      setEditingId(null);
      toast.success('Categoria atualizada.');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || 'Erro ao atualizar categoria.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/password-vaults/${vaultId}/categories/${id}`);
    },
    onSuccess: () => {
      invalidateCategories();
      setCategoryToDelete(null);
      toast.success('Categoria excluída.');
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || 'Erro ao excluir categoria.');
      setCategoryToDelete(null);
    },
  });

  const createAction = useAsyncAction(async (name: string) => {
    try {
      await createMutation.mutateAsync(name);
    } catch {
      // Erro já tratado no onError da mutation
    }
  });

  const updateAction = useAsyncAction(async ({ id, name }: { id: string; name: string }) => {
    try {
      await updateMutation.mutateAsync({ id, name });
    } catch {
      // Erro já tratado no onError da mutation
    }
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    createAction.execute(trimmed);
  };

  const handleUpdate = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    const trimmed = editValue.trim();
    if (!trimmed) return;
    updateAction.execute({ id, name: trimmed });
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>Categorias — {vault?.name}</DialogTitle>
            <DialogDescription className="sr-only">
              Gerenciamento de categorias isoladas deste cofre.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="flex gap-2">
            <Input
              placeholder="Nova categoria..."
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              maxLength={80}
              className="bg-background flex-1 h-9 text-sm"
            />
            <Button
              type="submit"
              size="sm"
              className="h-9 shrink-0"
              disabled={!newName.trim()}
              loading={createAction.isLoading || createMutation.isPending}
              loadingText="Adicionando..."
            >
              <Plus className="w-4 h-4 mr-1.5" />
              Adicionar
            </Button>
          </form>

          <div className="border border-border rounded-lg bg-background overflow-hidden">
            <div className="max-h-[320px] overflow-y-auto divide-y divide-border">
              {isLoading ? (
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
                      {editingId === cat.id ? (
                        <form
                          onSubmit={(e) => handleUpdate(e, cat.id)}
                          className="flex items-center gap-2 w-full"
                        >
                          <Input
                            autoFocus
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            maxLength={80}
                            className="h-8 text-sm bg-background flex-1"
                          />
                          <Button
                            type="submit"
                            size="sm"
                            disabled={!editValue.trim()}
                            loading={updateAction.isLoading || updateMutation.isPending}
                            loadingText="Salvando..."
                          >
                            Salvar
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={updateAction.isLoading || updateMutation.isPending}
                            onClick={() => setEditingId(null)}
                          >
                            Cancelar
                          </Button>
                        </form>
                      ) : (
                        <>
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-sm font-medium text-foreground truncate">
                              {cat.name}
                            </span>
                            <Badge variant="outline" className="text-[11px] tabular-nums shrink-0">
                              {pwdCount} {pwdCount === 1 ? 'credencial' : 'credenciais'}
                            </Badge>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-foreground"
                              onClick={() => {
                                setEditingId(cat.id);
                                setEditValue(cat.name);
                              }}
                              title="Renomear categoria"
                            >
                              <Edit className="w-4 h-4" />
                            </Button>

                            {canManageDelete && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                                disabled={pwdCount > 0 || deleteMutation.isPending}
                                title={
                                  pwdCount > 0
                                    ? 'Remova as credenciais desta categoria antes de excluí-la'
                                    : 'Excluir categoria'
                                }
                                onClick={() => setCategoryToDelete(cat)}
                              >
                                <Trash className="w-4 h-4" />
                              </Button>
                            )}
                          </div>
                        </>
                      )}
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
        open={Boolean(categoryToDelete)}
        onOpenChange={(isOpen) => !isOpen && setCategoryToDelete(null)}
        title="Excluir Categoria"
        description={`Excluir a categoria "${categoryToDelete?.name}"?`}
        confirmText="Excluir"
        loadingText="Excluindo..."
        onConfirm={async () => {
          if (categoryToDelete) {
            await deleteMutation.mutateAsync(categoryToDelete.id);
          }
        }}
      />
    </>
  );
}
