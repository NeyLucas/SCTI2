import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, Edit, Trash, Search, MoreHorizontal, UserCheck, UserX, KeyRound, ShieldAlert, Filter, Briefcase } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { getAvatarColor, getAvatarUrl } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { atomicCache } from "@/lib/cacheUtils";
import { toast } from "sonner";
import { UserModal } from "@/components/users/UserModal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTablePagination, usePagination } from "@/components/common/DataTablePagination";
import { useAuth } from "@/store/useAuth";
import { usePermissions } from "@/hooks/usePermissions";
import { DetailsModal } from "@/components/ui/details-modal";
import type { AccessProfile, Department } from "@/types";

export function Users() {
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const [filterProfileId, setFilterProfileId] = useState("ALL");
  const [filterDepartmentId, setFilterDepartmentId] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);

  const [userToDelete, setUserToDelete] = useState<any>(null);
  const [userToReset, setUserToReset] = useState<any>(null);
  const [userToToggleStatus, setUserToToggleStatus] = useState<any>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedUserDetails, setSelectedUserDetails] = useState<any>(null);

  const { data: usersData = [], isLoading: usersLoading } = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const response = await api.get('/users');
      return response.data.users;
    }
  });

  const { data: profiles = [] } = useQuery<AccessProfile[]>({
    queryKey: ['access-profiles'],
    queryFn: async () => {
      const response = await api.get<AccessProfile[]>('/access-profiles');
      return response.data;
    }
  });

  const { data: departments = [] } = useQuery<Department[]>({
    queryKey: ['departments'],
    queryFn: async () => {
      const response = await api.get<Department[]>('/departments');
      return response.data;
    }
  });

  useEffect(() => {
    const viewId = searchParams.get('view');
    if (viewId && usersData.length > 0) {
      const user = usersData.find((u: any) => u.id === viewId);
      if (user) {
        setSelectedUser(user);
        setIsModalOpen(true);
        searchParams.delete('view');
        setSearchParams(searchParams, { replace: true });
      }
    }
  }, [searchParams, usersData, setSearchParams]);

  const { canCreate, canEdit, canDelete, isSystemAdmin: currentIsSystemAdmin } = usePermissions("users");

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/users/${id}`);
      return id;
    },
    onSuccess: (deletedId) => {
      atomicCache.removeItem(queryClient, ['users'], deletedId);
      toast.success("Usuário excluído com sucesso");
      setUserToDelete(null);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "Erro ao excluir usuário");
      setUserToDelete(null);
    }
  });

  const resetPasswordMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.patch(`/users/${id}/password-reset`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success("Senha redefinida para o padrão com sucesso");
      setUserToReset(null);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "Erro ao redefinir senha");
      setUserToReset(null);
    }
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string, status: string }) => {
      await api.put(`/users/${id}`, { status });
      return { id, status };
    },
    onSuccess: ({ id, status }, variables) => {
      atomicCache.patchItem(queryClient, ['users'], id, { status });
      toast.success(variables.status === 'ACTIVE' ? "Usuário ativado com sucesso" : "Usuário desativado com sucesso");
      setUserToToggleStatus(null);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "Erro ao alterar status do usuário");
      setUserToToggleStatus(null);
    }
  });

  const handleCreate = () => {
    setSelectedUser(null);
    setIsModalOpen(true);
  };

  const handleEdit = (user: any) => {
    setSelectedUser(user);
    setIsModalOpen(true);
  };

  const filteredUsers = (usersData || []).filter((user: any) => {
    if (!user || typeof user !== 'object') return false;
    const name = (user.name || "").toLowerCase();
    const email = (user.email || "").toLowerCase();
    const term = (searchTerm || "").toLowerCase();
    const matchesSearch = name.includes(term) || email.includes(term);

    const userProfileId = user.profileId || user.profile?.id || "";
    const userDepartmentId = user.departmentId || user.department?.id || "";

    const matchesProfile = filterProfileId === "ALL" || userProfileId === filterProfileId;
    const matchesDepartment = filterDepartmentId === "ALL" || userDepartmentId === filterDepartmentId;
    const matchesStatus = filterStatus === "ALL" || user.status === filterStatus;

    return matchesSearch && matchesProfile && matchesDepartment && matchesStatus;
  });

  const {
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedUsers,
  } = usePagination(filteredUsers, 10);

  const renderProfileBadge = (user: any) => {
    const profileName = user.profile?.name || user.role;
    const isAdminProfile = Boolean(user.isSystemAdmin || user.profile?.isSystemAdmin);

    if (isAdminProfile) {
      return (
        <Badge variant="destructive" className="bg-destructive/10 text-destructive border-transparent text-xs gap-1 hover:bg-destructive/20">
          <ShieldAlert className="w-3 h-3" /> {profileName}
        </Badge>
      );
    }

    return (
      <Badge variant="outline" className="bg-background">
        {profileName}
      </Badge>
    );
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Usuários do Sistema</h1>
        </div>
        {canCreate && (
          <Button className="w-full sm:w-auto shrink-0" onClick={handleCreate}>
            <Plus className="w-4 h-4 mr-2" /> Novo Usuário
          </Button>
        )}
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold">Equipe</CardTitle>
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Buscar usuário..."
                    className="pl-9 w-full bg-background border-border"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-9 w-9 shrink-0"
                  onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                  title="Filtros avançados"
                >
                  <Filter className="w-4 h-4" />
                </Button>
              </div>

              {showAdvancedFilters && (
                <div className="flex flex-wrap sm:flex-nowrap gap-2 animate-in slide-in-from-top-2 pt-1">
                  <Select value={filterProfileId} onValueChange={setFilterProfileId}>
                    <SelectTrigger className="w-[190px] bg-background">
                      <SelectValue placeholder="Perfil de Acesso" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">Todos os Perfis</SelectItem>
                      {profiles.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select value={filterDepartmentId} onValueChange={setFilterDepartmentId}>
                    <SelectTrigger className="w-[180px] bg-background">
                      <SelectValue placeholder="Setor" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">Todos os Setores</SelectItem>
                      {departments.map((d) => (
                        <SelectItem key={d.id} value={d.id}>
                          {d.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select value={filterStatus} onValueChange={setFilterStatus}>
                    <SelectTrigger className="w-[160px] bg-background">
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">Qualquer Status</SelectItem>
                      <SelectItem value="ACTIVE">Ativos</SelectItem>
                      <SelectItem value="INACTIVE">Inativos</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Usuário</TableHead>
                <TableHead className="hidden sm:table-cell">Perfil de Acesso</TableHead>
                <TableHead className="hidden md:table-cell">Setor</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {usersLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                    Carregando usuários...
                  </TableCell>
                </TableRow>
              ) : filteredUsers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                    Nenhum usuário encontrado.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedUsers.map((user: any) => {
                  const targetIsAdmin = Boolean(user.isSystemAdmin || user.profile?.isSystemAdmin);
                  const canManageTarget = !user.isGlobalAdmin && (currentIsSystemAdmin || !targetIsAdmin);

                  return (
                    <TableRow
                      key={user.id}
                      className="cursor-pointer hover:bg-muted/50 transition-colors"
                      onClick={(e) => {
                        const target = e.target as HTMLElement;
                        if (target.closest('button, a, input, [role="menuitem"], .no-row-click')) return;
                        setSelectedUserDetails(user);
                        setDetailsModalOpen(true);
                      }}
                    >
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-3">
                          <Avatar>
                            <AvatarImage src={getAvatarUrl(user.avatar)} className="object-cover" />
                            <AvatarFallback className={`${getAvatarColor(user.name || '')} text-white`}>
                              {(user.name || 'U').charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <div className="font-semibold flex items-center gap-2">
                              {user.name || 'Sem nome'} {currentUser?.id === user.id && "(Você)"}
                              {user.isGlobalAdmin && (
                                <Badge variant="default" className="text-[10px] px-1.5 py-0 h-4 uppercase">Global</Badge>
                              )}
                            </div>
                            <div className="text-xs text-muted-foreground">{user.email || ''}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        {renderProfileBadge(user)}
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <span className="inline-flex items-center gap-1.5 text-sm text-foreground">
                          <Briefcase className="w-3.5 h-3.5 text-muted-foreground" />
                          {user.department?.name || "—"}
                        </span>
                      </TableCell>
                      <TableCell>
                        {user.status === 'ACTIVE' ? (
                          <Badge variant="success" className="text-[10px] uppercase gap-1 bg-success/20 text-success hover:bg-success/30 border-transparent">
                            <UserCheck className="w-3 h-3" /> Ativo
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px] uppercase gap-1 text-muted-foreground">
                            <UserX className="w-3 h-3" /> Inativo
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right no-row-click" onClick={e => e.stopPropagation()}>
                        {(canEdit || canDelete) && canManageTarget && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <MoreHorizontal className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {canEdit && (
                                <>
                                  <DropdownMenuItem className="cursor-pointer" onClick={() => handleEdit(user)}>
                                    <Edit className="w-4 h-4 mr-2" /> Editar
                                  </DropdownMenuItem>
                                  <DropdownMenuItem className="cursor-pointer text-amber-500 focus:bg-amber-500/10 focus:text-amber-500" onClick={() => setUserToReset(user)}>
                                    <KeyRound className="w-4 h-4 mr-2" /> Redefinir Senha
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    className={`cursor-pointer ${user.status === 'ACTIVE' ? 'text-orange-500 focus:bg-orange-500/10 focus:text-orange-500' : 'text-success focus:bg-success/10 focus:text-success'}`}
                                    onClick={() => setUserToToggleStatus(user)}
                                  >
                                    {user.status === 'ACTIVE' ? (
                                      <><UserX className="w-4 h-4 mr-2" /> Desativar Usuário</>
                                    ) : (
                                      <><UserCheck className="w-4 h-4 mr-2" /> Ativar Usuário</>
                                    )}
                                  </DropdownMenuItem>
                                </>
                              )}

                              {canDelete && (
                                <>
                                  {canEdit && <DropdownMenuSeparator />}
                                  <DropdownMenuItem
                                    className="cursor-pointer text-destructive focus:bg-destructive/10 focus:text-destructive"
                                    onClick={() => setUserToDelete(user)}
                                    disabled={currentUser?.id === user.id}
                                  >
                                    <Trash className="w-4 h-4 mr-2" /> Excluir
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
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
            itemLabel="usuários"
          />
        </CardContent>
      </Card>

      <UserModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['users'] })}
        user={selectedUser}
      />

      <ConfirmDialog
        open={!!userToDelete}
        onOpenChange={(open) => !open && setUserToDelete(null)}
        title="Excluir Usuário"
        description={`Tem certeza que deseja excluir o usuário ${userToDelete?.name}? Essa ação não poderá ser desfeita e todos os dados vinculados a ele poderão ser afetados.`}
        confirmText="Excluir"
        loadingText="Excluindo..."
        variant="destructive"
        isLoading={deleteMutation.isPending}
        onConfirm={async () => {
          if (userToDelete) {
            await deleteMutation.mutateAsync(userToDelete.id);
          }
        }}
      />

      <ConfirmDialog
        open={!!userToReset}
        onOpenChange={(open) => !open && setUserToReset(null)}
        title="Redefinir Senha"
        description={`Tem certeza que deseja redefinir a senha de ${userToReset?.name}? A senha dele voltará para o padrão do sistema e ele será obrigado a criar uma nova senha no próximo login.`}
        confirmText="Redefinir Senha"
        loadingText="Redefinindo..."
        variant="destructive"
        isLoading={resetPasswordMutation.isPending}
        onConfirm={async () => {
          if (userToReset) {
            await resetPasswordMutation.mutateAsync(userToReset.id);
          }
        }}
      />

      <ConfirmDialog
        open={!!userToToggleStatus}
        onOpenChange={(open) => !open && setUserToToggleStatus(null)}
        title={userToToggleStatus?.status === 'ACTIVE' ? "Desativar Usuário" : "Ativar Usuário"}
        description={
          userToToggleStatus?.status === 'ACTIVE'
            ? `Tem certeza que deseja desativar o acesso de ${userToToggleStatus?.name}? Ele não poderá mais fazer login no sistema.`
            : `Tem certeza que deseja reativar o acesso de ${userToToggleStatus?.name}? Ele voltará a ter acesso ao sistema.`
        }
        confirmText={userToToggleStatus?.status === 'ACTIVE' ? "Desativar" : "Ativar"}
        loadingText="Atualizando..."
        variant={userToToggleStatus?.status === 'ACTIVE' ? "destructive" : "default"}
        isLoading={toggleStatusMutation.isPending}
        onConfirm={async () => {
          if (userToToggleStatus) {
            await toggleStatusMutation.mutateAsync({
              id: userToToggleStatus.id,
              status: userToToggleStatus.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
            });
          }
        }}
      />

      {selectedUserDetails && (
        <DetailsModal
          isOpen={detailsModalOpen}
          onClose={() => setDetailsModalOpen(false)}
          headerPrefix={
            <Avatar className="w-12 h-12 border border-border shrink-0">
              <AvatarImage src={getAvatarUrl(selectedUserDetails.avatar)} className="object-cover" />
              <AvatarFallback className={`${getAvatarColor(selectedUserDetails.name)} text-white font-bold text-lg`}>
                {selectedUserDetails.name.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
          }
          title={selectedUserDetails.name}
          description={selectedUserDetails.email}
          details={[
            { label: "Perfil de Acesso", value: renderProfileBadge(selectedUserDetails) },
            {
              label: "Setor",
              value: (
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
                  <Briefcase className="w-3.5 h-3.5 text-muted-foreground" />
                  {selectedUserDetails.department?.name || "—"}
                </span>
              ),
            },
            {
              label: "Status",
              value: selectedUserDetails.status === 'ACTIVE' ? (
                <Badge variant="success" className="text-[10px] uppercase gap-1 bg-success/20 text-success hover:bg-success/30 border-transparent">
                  <UserCheck className="w-3 h-3" /> Ativo
                </Badge>
              ) : (
                <Badge variant="secondary" className="text-[10px] uppercase gap-1 text-muted-foreground">
                  <UserX className="w-3 h-3" /> Inativo
                </Badge>
              )
            }
          ]}
        />
      )}
    </div>
  );
}
