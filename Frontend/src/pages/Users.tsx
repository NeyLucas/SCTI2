import { useState } from "react";
import { Plus, Edit, Trash, Search, MoreHorizontal, UserCheck, UserX, KeyRound, ShieldAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { UserModal } from "@/components/users/UserModal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useAuth } from "@/store/useAuth";

export function Users() {
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);

  const [userToDelete, setUserToDelete] = useState<any>(null);
  const [userToReset, setUserToReset] = useState<any>(null);

  const { data: usersData, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const response = await api.get('/users');
      return response.data.users;
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/users/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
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

  const handleCreate = () => {
    setSelectedUser(null);
    setIsModalOpen(true);
  };

  const handleEdit = (user: any) => {
    setSelectedUser(user);
    setIsModalOpen(true);
  };

  const filteredUsers = (usersData || []).filter((user: any) => 
    user.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    user.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Usuários do Sistema</h1>
          <p className="text-muted-foreground mt-2">Gerencie os acessos, cargos e permissões da equipe.</p>
        </div>
        <Button className="shrink-0" onClick={handleCreate}>
          <Plus className="w-4 h-4 mr-2" />
          Novo Usuário
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <CardTitle>Equipe ({filteredUsers.length})</CardTitle>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Buscar usuário..." 
                className="pl-9 w-full bg-white dark:bg-slate-900 border-border" 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Usuário</TableHead>
                <TableHead>Papel</TableHead>
                <TableHead>Privilégios</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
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
                filteredUsers.map((user: any) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-3">
                        <Avatar>
                          <AvatarImage src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${user.name}`} />
                          <AvatarFallback>{user.name.charAt(0)}</AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="font-semibold">{user.name} {currentUser?.id === user.id && "(Você)"}</div>
                          <div className="text-xs text-muted-foreground">{user.email}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="bg-background">{user.role}</Badge>
                    </TableCell>
                    <TableCell>
                      {user.isAdmin ? (
                        <Badge variant="destructive" className="bg-destructive/10 text-destructive border-transparent text-[10px] gap-1 hover:bg-destructive/20">
                          <ShieldAlert className="w-3 h-3" /> Admin Global
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground text-xs italic">Padrão</span>
                      )}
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
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem className="cursor-pointer" onClick={() => handleEdit(user)}>
                            <Edit className="w-4 h-4 mr-2" /> Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem className="cursor-pointer text-amber-500 focus:bg-amber-500/10 focus:text-amber-500" onClick={() => setUserToReset(user)}>
                            <KeyRound className="w-4 h-4 mr-2" /> Redefinir Senha
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem 
                            className="cursor-pointer text-destructive focus:bg-destructive/10 focus:text-destructive" 
                            onClick={() => setUserToDelete(user)}
                            disabled={currentUser?.id === user.id}
                          >
                            <Trash className="w-4 h-4 mr-2" /> Excluir
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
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
        variant="destructive"
        isLoading={deleteMutation.isPending}
        onConfirm={() => userToDelete && deleteMutation.mutate(userToDelete.id)}
      />

      <ConfirmDialog
        open={!!userToReset}
        onOpenChange={(open) => !open && setUserToReset(null)}
        title="Redefinir Senha"
        description={`Tem certeza que deseja redefinir a senha de ${userToReset?.name}? A senha dele voltará para o padrão do sistema e ele será obrigado a criar uma nova senha no próximo login.`}
        confirmText="Redefinir Senha"
        variant="destructive"
        isLoading={resetPasswordMutation.isPending}
        onConfirm={() => userToReset && resetPasswordMutation.mutate(userToReset.id)}
      />
    </div>
  );
}
