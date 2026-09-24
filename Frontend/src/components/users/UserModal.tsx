import { useState, useEffect } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { atomicCache } from "@/lib/cacheUtils";
import { api } from "@/lib/api";

const userSchema = z.object({
  name: z.string().min(2, "O nome deve ter no mínimo 2 caracteres"),
  email: z.string().email("E-mail inválido"),
  role: z.enum(['ADMIN', 'SUPERVISOR', 'ASSISTENTE', 'AUXILIAR', 'ESTAGIARIO', 'APRENDIZ']),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  isAdmin: z.boolean().optional(),
});

type UserForm = z.infer<typeof userSchema>;

interface UserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  user?: any; // Se passado, é edição. Se não, criação.
}

export function UserModal({ isOpen, onClose, onSuccess, user }: UserModalProps) {
  const [isLoading, setIsLoading] = useState(false);

  const { register, handleSubmit, setValue, watch, reset, formState: { errors } } = useForm<UserForm>({
    resolver: zodResolver(userSchema),
    defaultValues: {
      role: 'APRENDIZ',
      status: 'ACTIVE',
      isAdmin: false
    }
  });

  const roleValue = watch("role");
  const statusValue = watch("status");
  const isAdminValue = watch("isAdmin");

  useEffect(() => {
    if (user && isOpen) {
      reset({
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        isAdmin: user.isAdmin
      });
    } else if (isOpen) {
      reset({
        name: '',
        email: '',
        role: 'APRENDIZ',
        status: 'ACTIVE',
        isAdmin: false
      });
    }
  }, [user, isOpen, reset]);

  const queryClient = useQueryClient();

  const onSubmit = async (data: UserForm) => {
    setIsLoading(true);
    try {
      if (user) {
        // Edit
        const res = await api.put(`/users/${user.id}`, data);
        const updatedUser = res.data?.user || res.data || { ...user, ...data };
        atomicCache.updateItem(queryClient, ['users'], updatedUser);
        toast.success("Usuário atualizado com sucesso!");
      } else {
        // Create
        const res = await api.post('/users', data);
        const newUser = res.data?.user || res.data;
        if (newUser && newUser.id) {
          atomicCache.addItem(queryClient, ['users'], newUser);
        } else {
          queryClient.invalidateQueries({ queryKey: ['users'] });
        }
        toast.success("Usuário cadastrado com sucesso! A senha provisória padrão foi definida.");
      }
      onSuccess();
      onClose();
    } catch (error: any) {
      toast.error(error.response?.data?.error || "Erro ao salvar usuário");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md bg-white dark:bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-xl">
            {user ? "Editar Usuário" : "Novo Usuário"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mt-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nome Completo</Label>
            <Input id="name" placeholder="Ex: João da Silva" {...register("name")} />
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">E-mail Corporativo</Label>
            <Input id="email" type="email" placeholder="nome@serrana.com.br" {...register("email")} />
            {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Cargo / Papel</Label>
              <Select value={roleValue} onValueChange={(val: any) => setValue("role", val)}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="SUPERVISOR">Supervisor</SelectItem>
                  <SelectItem value="ASSISTENTE">Assistente</SelectItem>
                  <SelectItem value="AUXILIAR">Auxiliar</SelectItem>
                  <SelectItem value="ESTAGIARIO">Estagiário</SelectItem>
                  <SelectItem value="APRENDIZ">Aprendiz</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {user && (
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={statusValue} onValueChange={(val: any) => setValue("status", val)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ACTIVE">Ativo</SelectItem>
                    <SelectItem value="INACTIVE">Inativo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <div className="flex items-center space-x-2 pt-2 border-t mt-4 border-border/50">
            <input 
              type="checkbox" 
              id="isAdmin" 
              className="rounded border-border text-primary focus:ring-primary h-4 w-4 bg-background"
              checked={isAdminValue}
              onChange={(e) => setValue("isAdmin", e.target.checked)}
            />
            <Label htmlFor="isAdmin" className="font-medium cursor-pointer">Privilégios de Administrador</Label>
          </div>

          <DialogFooter className="pt-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {user ? "Salvar Alterações" : "Cadastrar Usuário"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
