import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Save,
  ShieldAlert,
  Loader2,
  ChevronDown,
  ChevronRight,
  Plus,
  Edit,
  Trash2,
  Users,
} from "lucide-react";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { AnimatedTabs } from "@/components/ui/animated-tabs";
import { MODULE_GROUPS, ACTIONS } from "@/lib/rbac";
import { usePermissions } from "@/hooks/usePermissions";
import type { AccessProfile, PermissionsMap } from "@/types";
import { cn } from "@/lib/utils";

export function PermissionMatrix() {
  const queryClient = useQueryClient();
  const { canEdit } = usePermissions("settings");

  const [selectedProfileId, setSelectedProfileId] = useState<string>("");
  const [activeGroup, setActiveGroup] = useState(MODULE_GROUPS[0]?.id || "geral");
  const [localPermissions, setLocalPermissions] = useState<PermissionsMap>({});
  const [expandedParents, setExpandedParents] = useState<Record<string, boolean>>({});

  // Create/Edit Profile Modal state
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<AccessProfile | null>(null);
  const [profileName, setProfileName] = useState("");
  const [profileDescription, setProfileDescription] = useState("");

  // Delete Profile Confirm state
  const [profileToDelete, setProfileToDelete] = useState<AccessProfile | null>(null);

  const { data: profiles = [], isLoading } = useQuery<AccessProfile[]>({
    queryKey: ["access-profiles"],
    queryFn: async () => {
      const response = await api.get<AccessProfile[]>("/access-profiles");
      return response.data;
    },
  });

  const editableProfiles = useMemo(
    () => profiles.filter((p) => !p.isSystemAdmin),
    [profiles]
  );

  // Select first editable profile automatically when profiles load or current selection is removed
  useEffect(() => {
    if (editableProfiles.length === 0) return;
    const stillExists = editableProfiles.some((p) => p.id === selectedProfileId);
    if (!selectedProfileId || !stillExists) {
      setSelectedProfileId(editableProfiles[0].id);
    }
  }, [editableProfiles, selectedProfileId]);

  const selectedProfile =
    editableProfiles.find((p) => p.id === selectedProfileId) || null;

  // Keep local permissions synced with the selected profile
  useEffect(() => {
    if (selectedProfile) {
      setLocalPermissions(
        JSON.parse(JSON.stringify(selectedProfile.permissions || {}))
      );
    }
  }, [selectedProfile]);

  // Collapse sub-module cards by default whenever switching profiles
  useEffect(() => {
    setExpandedParents({});
  }, [selectedProfileId]);

  const savePermissionsMutation = useMutation({
    mutationFn: async ({
      id,
      permissions,
    }: {
      id: string;
      permissions: PermissionsMap;
    }) => {
      const res = await api.put<AccessProfile>(`/access-profiles/${id}`, {
        permissions,
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["access-profiles"] });
      queryClient.invalidateQueries({ queryKey: ["my-access-profile"] });
      toast.success("Permissões salvas com sucesso!");
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "Erro ao salvar permissões.");
    },
  });

  const createProfileMutation = useMutation({
    mutationFn: async (payload: { name: string; description: string | null }) => {
      const res = await api.post<AccessProfile>("/access-profiles", {
        ...payload,
        permissions: {},
      });
      return res.data;
    },
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["access-profiles"] });
      setSelectedProfileId(created.id);
      setProfileDialogOpen(false);
      toast.success("Perfil criado com sucesso!");
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "Erro ao criar perfil.");
    },
  });

  const updateProfileInfoMutation = useMutation({
    mutationFn: async ({
      id,
      name,
      description,
    }: {
      id: string;
      name: string;
      description: string | null;
    }) => {
      const res = await api.put<AccessProfile>(`/access-profiles/${id}`, {
        name,
        description,
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["access-profiles"] });
      queryClient.invalidateQueries({ queryKey: ["my-access-profile"] });
      setProfileDialogOpen(false);
      toast.success("Perfil atualizado com sucesso!");
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "Erro ao atualizar perfil.");
    },
  });

  const deleteProfileMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/access-profiles/${id}`);
      return id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["access-profiles"] });
      setProfileToDelete(null);
      toast.success("Perfil excluído com sucesso!");
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "Erro ao excluir perfil.");
      setProfileToDelete(null);
    },
  });

  const openCreateDialog = () => {
    setEditingProfile(null);
    setProfileName("");
    setProfileDescription("");
    setProfileDialogOpen(true);
  };

  const openEditDialog = (profile: AccessProfile) => {
    setEditingProfile(profile);
    setProfileName(profile.name);
    setProfileDescription(profile.description || "");
    setProfileDialogOpen(true);
  };

  const handleProfileFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = profileName.trim();
    if (trimmedName.length < 2) {
      toast.error("O nome do perfil deve ter no mínimo 2 caracteres.");
      return;
    }
    const desc = profileDescription.trim() || null;
    if (editingProfile) {
      updateProfileInfoMutation.mutate({
        id: editingProfile.id,
        name: trimmedName,
        description: desc,
      });
    } else {
      createProfileMutation.mutate({
        name: trimmedName,
        description: desc,
      });
    }
  };

  if (isLoading && profiles.length === 0) {
    return (
      <div className="flex justify-center p-8">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const isReadOnly = !canEdit;

  const handleToggle = (moduleId: string, action: string, checked: boolean) => {
    if (isReadOnly) return;

    const hasSubModules = MODULE_GROUPS.some((g) =>
      g.modules.some(
        (m: any) =>
          m.id === moduleId && Array.isArray(m.subModules) && m.subModules.length > 0
      )
    );
    if (hasSubModules && action === "view") {
      setExpandedParents((prev) => ({ ...prev, [moduleId]: checked }));
    }

    setLocalPermissions((prev) => {
      const next: PermissionsMap = JSON.parse(JSON.stringify(prev || {}));
      if (!Array.isArray(next[moduleId])) next[moduleId] = [];

      let currentActions = [...next[moduleId]];

      if (checked && !currentActions.includes(action)) {
        currentActions.push(action);
      } else if (!checked) {
        currentActions = currentActions.filter((a) => a !== action);
      }

      if (action === "view" && !checked) {
        currentActions = [];
      }

      next[moduleId] = currentActions;
      return next;
    });
  };

  const handleToggleAll = (moduleId: string, allowedActions: string[]) => {
    if (isReadOnly) return;

    setLocalPermissions((prev) => {
      const next: PermissionsMap = JSON.parse(JSON.stringify(prev || {}));
      const current = Array.isArray(next[moduleId]) ? next[moduleId] : [];
      if (current.length === allowedActions.length) {
        next[moduleId] = [];
      } else {
        next[moduleId] = [...allowedActions];
      }
      return next;
    });
  };

  const handleToggleGroupedAll = (
    groupedItems: Array<{ id: string; action: string }>
  ) => {
    if (isReadOnly) return;

    setLocalPermissions((prev) => {
      const next: PermissionsMap = JSON.parse(JSON.stringify(prev || {}));
      const allChecked = groupedItems.every(
        (item) =>
          Array.isArray(next[item.id]) && next[item.id].includes(item.action)
      );

      for (const item of groupedItems) {
        next[item.id] = allChecked ? [] : [item.action];
      }

      return next;
    });
  };

  const handleSavePermissions = () => {
    if (!selectedProfile || isReadOnly) return;
    savePermissionsMutation.mutate({
      id: selectedProfile.id,
      permissions: localPermissions,
    });
  };

  const toggleExpand = (modId: string) => {
    setExpandedParents((prev) => ({
      ...prev,
      [modId]: !prev[modId],
    }));
  };

  const renderModuleCard = (mod: any, isSubModule = false) => {
    const groupedItems: Array<{
      id: string;
      label: string;
      icon?: any;
      action: string;
    }> = Array.isArray(mod.groupedModules) ? mod.groupedModules : [];
    const isGrouped = groupedItems.length > 0;

    const currentPermissions: string[] = Array.isArray(localPermissions?.[mod.id])
      ? localPermissions[mod.id]
      : [];

    const allGroupedChecked =
      isGrouped &&
      groupedItems.every(
        (item) =>
          Array.isArray(localPermissions?.[item.id]) &&
          localPermissions[item.id].includes(item.action)
      );

    const Icon = mod.icon;
    const hasView = currentPermissions.includes("view");
    const hasSubModules = mod.subModules && mod.subModules.length > 0;
    const isExpanded = Boolean(expandedParents[mod.id]);

    return (
      <div
        key={mod.id}
        className={cn(
          isSubModule
            ? "mt-4 ml-6 pl-4 border-l-2 border-primary/20 relative"
            : mod.fullWidth && "lg:col-span-2"
        )}
      >
        {isSubModule && (
          <div className="absolute -left-[2px] top-6 w-4 h-[2px] bg-primary/20" />
        )}
        <Card className={cn("overflow-hidden", isSubModule && "border-muted/60")}>
          <CardHeader
            className={cn(
              "pb-3 py-3 px-4 border-b",
              isSubModule ? "bg-muted/10" : "bg-muted/30"
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className={cn(
                    "p-1.5 rounded-md shrink-0",
                    mod.bgClass || "bg-primary/10",
                    mod.colorClass || "text-primary"
                  )}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <CardTitle className="text-base flex items-center gap-2 truncate">
                  <span className="truncate">{mod.label}</span>
                  {hasSubModules && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="w-6 h-6 ml-1 shrink-0"
                      onClick={() => toggleExpand(mod.id)}
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                    </Button>
                  )}
                </CardTitle>
              </div>
              {(isGrouped || mod.actions.length > 1) && !isReadOnly && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-[11px] shrink-0"
                  onClick={() =>
                    isGrouped
                      ? handleToggleGroupedAll(groupedItems)
                      : handleToggleAll(mod.id, mod.actions)
                  }
                >
                  {isGrouped
                    ? allGroupedChecked
                      ? "Desmarcar Todos"
                      : "Marcar Todos"
                    : currentPermissions.length === mod.actions.length
                    ? "Desmarcar Todos"
                    : "Marcar Todos"}
                </Button>
              )}
            </div>
          </CardHeader>
          {isGrouped ? (
            <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
              {groupedItems.map((item) => {
                const ItemIcon = item.icon;
                const itemPermissions = Array.isArray(localPermissions?.[item.id])
                  ? localPermissions[item.id]
                  : [];
                const isChecked = itemPermissions.includes(item.action);
                const switchId = `${selectedProfile?.id || "profile"}-${item.id}-${item.action}`;

                return (
                  <div key={item.id} className="flex items-center space-x-2">
                    <Switch
                      id={switchId}
                      checked={isChecked}
                      onCheckedChange={(c) => handleToggle(item.id, item.action, c)}
                      disabled={isReadOnly}
                    />
                    <Label
                      htmlFor={switchId}
                      className={cn(
                        "text-sm flex items-center gap-1.5",
                        isReadOnly
                          ? "text-muted-foreground/60 cursor-not-allowed"
                          : isChecked
                          ? "text-foreground cursor-pointer"
                          : "text-muted-foreground cursor-pointer"
                      )}
                    >
                      {ItemIcon && (
                        <ItemIcon
                          className={cn(
                            "w-3.5 h-3.5 shrink-0",
                            isChecked ? "text-primary" : "text-muted-foreground/70"
                          )}
                        />
                      )}
                      <span>{item.label}</span>
                    </Label>
                  </div>
                );
              })}
            </CardContent>
          ) : (
            <CardContent className="p-4 grid grid-cols-2 gap-y-4 gap-x-2">
              {ACTIONS.map((action) => {
                if (!mod.actions.includes(action.id)) {
                  return null;
                }

                const isChecked = currentPermissions.includes(action.id);
                const requiresView = mod.actions.includes("view");
                const isActionDisabled =
                  isReadOnly || (action.id !== "view" && requiresView && !hasView);

                const switchId = `${selectedProfile?.id || "profile"}-${mod.id}-${action.id}`;

                return (
                  <div key={action.id} className="flex items-center space-x-2 min-w-0">
                    <Switch
                      id={switchId}
                      checked={isChecked}
                      onCheckedChange={(c) => handleToggle(mod.id, action.id, c)}
                      disabled={isActionDisabled}
                    />
                    <Label
                      htmlFor={switchId}
                      className={cn(
                        action.id === "return" ? "text-xs whitespace-nowrap leading-tight" : "text-sm",
                        isActionDisabled
                          ? "text-muted-foreground/60 cursor-not-allowed"
                          : isChecked
                          ? "text-foreground cursor-pointer"
                          : "text-muted-foreground cursor-pointer"
                      )}
                    >
                      {action.label}
                    </Label>
                  </div>
                );
              })}
            </CardContent>
          )}
        </Card>

        {hasSubModules && isExpanded && (
          <div className="flex flex-col gap-0 animate-in fade-in slide-in-from-top-2 duration-300">
            {mod.subModules.map((subMod: any) => renderModuleCard(subMod, true))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-card p-4 rounded-lg border border-border">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2 text-foreground">
            <ShieldAlert className="w-5 h-5 text-primary" />
            Perfis de Acesso (RBAC)
          </h3>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          {canEdit && (
            <>
              <Button
                variant="outline"
                onClick={openCreateDialog}
                className="shrink-0"
              >
                <Plus className="w-4 h-4 mr-2" />
                Novo Perfil
              </Button>
              <Button
                onClick={handleSavePermissions}
                disabled={savePermissionsMutation.isPending || isReadOnly}
                className="shrink-0"
              >
                {savePermissionsMutation.isPending ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Save className="w-4 h-4 mr-2" />
                )}
                Salvar Permissões
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="w-full flex flex-col md:flex-row gap-6 items-start">
        {/* Lista lateral de Perfis */}
        <div className="flex flex-col w-full md:w-56 shrink-0 space-y-1.5">
          {editableProfiles.map((profile) => {
            const isSelected = profile.id === selectedProfile?.id;
            const usersCount = profile._count?.users ?? 0;
            const isCustom = !profile.isSystemDefault;

            return (
              <div
                key={profile.id}
                className={cn(
                  "group flex items-center justify-between gap-2 px-3 py-2.5 rounded-md border transition-colors",
                  isSelected
                    ? "bg-primary/10 border-primary/30 text-foreground"
                    : "bg-card border-border/60 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                )}
              >
                <button
                  type="button"
                  onClick={() => setSelectedProfileId(profile.id)}
                  className="flex-1 text-left min-w-0 cursor-pointer"
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className={cn(
                        "text-sm truncate",
                        isSelected ? "font-semibold text-primary" : "font-medium text-foreground"
                      )}
                    >
                      {profile.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                      <Users className="w-3 h-3" />
                      {usersCount} {usersCount === 1 ? "usuário" : "usuários"}
                    </span>
                  </div>
                </button>

                {canEdit && isCustom && (
                  <div className="flex items-center gap-0.5 shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-foreground"
                      title="Editar nome/descrição"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditDialog(profile);
                      }}
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10"
                      title={
                        usersCount > 0
                          ? `Não é possível excluir: ${usersCount} usuário(s) vinculado(s)`
                          : "Excluir perfil"
                      }
                      disabled={usersCount > 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        setProfileToDelete(profile);
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Matriz de Permissões do Perfil Selecionado */}
        <div className="flex-1 min-w-0 w-full min-h-[400px] space-y-4">
          {selectedProfile && (
            <Tabs value={activeGroup} onValueChange={setActiveGroup} className="w-full">
              <div className="mb-5 overflow-x-hidden">
                <AnimatedTabs
                  tabs={MODULE_GROUPS.map((g) => ({ id: g.id, label: g.label }))}
                  activeTab={activeGroup}
                  onChange={setActiveGroup}
                  variant="underline"
                  layoutId="rbac-module-group-tabs"
                />
              </div>

              {MODULE_GROUPS.map((g) => (
                <TabsContent key={g.id} value={g.id} className="m-0 animate-in fade-in duration-300">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                    {g.modules.map((mod) => renderModuleCard(mod))}
                  </div>
                </TabsContent>
              ))}
            </Tabs>
          )}
        </div>
      </div>

      {/* Modal Criar / Editar Perfil */}
      <Dialog
        open={profileDialogOpen}
        onOpenChange={(open) => !open && setProfileDialogOpen(false)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingProfile ? "Editar Perfil de Acesso" : "Novo Perfil de Acesso"}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Informe o nome e uma descrição opcional para o perfil de acesso.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleProfileFormSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="profile-name">
                Nome do Perfil <span className="text-destructive ml-0.5">*</span>
              </Label>
              <Input
                id="profile-name"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                placeholder="Ex: Analista Financeiro"
                maxLength={60}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profile-description">Descrição</Label>
              <Textarea
                id="profile-description"
                value={profileDescription}
                onChange={(e) => setProfileDescription(e.target.value)}
                placeholder="Descrição opcional das responsabilidades deste perfil..."
                maxLength={200}
                rows={3}
              />
            </div>

            <DialogFooter className="gap-3 pt-4 border-t mt-2 flex flex-row justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setProfileDialogOpen(false)}
                disabled={
                  createProfileMutation.isPending ||
                  updateProfileInfoMutation.isPending
                }
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={
                  createProfileMutation.isPending ||
                  updateProfileInfoMutation.isPending
                }
              >
                {(createProfileMutation.isPending ||
                  updateProfileInfoMutation.isPending) && (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                )}
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirmação de Exclusão */}
      <ConfirmDialog
        open={!!profileToDelete}
        onOpenChange={(open) => !open && setProfileToDelete(null)}
        title="Excluir Perfil de Acesso"
        description={`Tem certeza que deseja excluir o perfil "${profileToDelete?.name}"? Esta ação não pode ser desfeita.`}
        confirmText="Excluir"
        loadingText="Excluindo..."
        cancelText="Cancelar"
        variant="destructive"
        isLoading={deleteProfileMutation.isPending}
        onConfirm={async () => {
          if (profileToDelete) {
            await deleteProfileMutation.mutateAsync(profileToDelete.id);
          }
        }}
      />
    </div>
  );
}
