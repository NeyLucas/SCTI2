import { useState, useEffect, useMemo } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { atomicCache } from "@/lib/cacheUtils";
import { api } from "@/lib/api";
import { useAllPermissions } from "@/hooks/usePermissions";
import type { AccessProfile, Department } from "@/types";

const userSchema = z.object({
  name: z.string().min(2, "O nome deve ter no mínimo 2 caracteres"),
  email: z.string().email("E-mail inválido"),
  profileId: z.string().uuid("Selecione um perfil de acesso"),
  departmentId: z.string().uuid("Selecione um setor"),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});

type UserForm = z.infer<typeof userSchema>;

interface UserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  user?: any;
}

export function UserModal({ isOpen, onClose, onSuccess, user }: UserModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const { isSystemAdmin } = useAllPermissions();
  const queryClient = useQueryClient();

  const { data: profiles = [] } = useQuery<AccessProfile[]>({
    queryKey: ["access-profiles"],
    queryFn: async () => {
      const res = await api.get<AccessProfile[]>("/access-profiles");
      return res.data;
    },
    enabled: isOpen,
  });

  const { data: departments = [] } = useQuery<Department[]>({
    queryKey: ["departments"],
    queryFn: async () => {
      const res = await api.get<Department[]>("/departments");
      return res.data;
    },
    enabled: isOpen,
  });

  const availableProfiles = useMemo(() => {
    if (isSystemAdmin) return profiles;
    return profiles.filter((p) => !p.isSystemAdmin);
  }, [profiles, isSystemAdmin]);

  const { register, handleSubmit, setValue, watch, reset, formState: { errors } } = useForm<UserForm>({
    resolver: zodResolver(userSchema),
    defaultValues: {
      name: '',
      email: '',
      profileId: '',
      departmentId: '',
      status: 'ACTIVE',
    }
  });

  const profileIdValue = watch("profileId");
  const departmentIdValue = watch("departmentId");
  const statusValue = watch("status");

  useEffect(() => {
    if (!isOpen) return;

    if (user) {
      reset({
        name: user.name || '',
        email: user.email || '',
        profileId: user.profileId || user.profile?.id || '',
        departmentId: user.departmentId || user.department?.id || '',
        status: user.status || 'ACTIVE',
      });
    } else {
      reset({
        name: '',
        email: '',
        profileId: '',
        departmentId: '',
        status: 'ACTIVE',
      });
    }
  }, [isOpen, user?.id, reset]);

  useEffect(() => {
    if (!isOpen || user) return;

    if (!profileIdValue && availableProfiles.length > 0) {
      const defaultProfile =
        availableProfiles.find((p) => p.legacyRole === 'APRENDIZ' || p.name.toLowerCase() === 'aprendiz') ||
        availableProfiles.find((p) => !p.isSystemAdmin) ||
        availableProfiles[0];
      if (defaultProfile?.id) {
        setValue("profileId", defaultProfile.id);
      }
    }

    if (!departmentIdValue && departments.length > 0) {
      const defaultDepartment =
        departments.find((d) => d.name.trim().toUpperCase() === 'TI') ||
        departments[0];
      if (defaultDepartment?.id) {
        setValue("departmentId", defaultDepartment.id);
      }
    }
  }, [isOpen, user, availableProfiles, departments, profileIdValue, departmentIdValue, setValue]);

  const onSubmit = async (data: UserForm) => {
    setIsLoading(true);
    try {
      if (user) {
        const payload = {
          name: data.name,
          email: data.email,
          profileId: data.profileId,
          departmentId: data.departmentId,
          status: data.status || 'ACTIVE',
        };
        const res = await api.put(`/users/${user.id}`, payload);
        const updatedUser = res.data?.user || res.data || { ...user, ...payload };
        atomicCache.updateItem(queryClient, ['users'], updatedUser);
        toast.success("Usuário atualizado com sucesso!");
      } else {
        const payload = {
          name: data.name,
          email: data.email,
          profileId: data.profileId,
          departmentId: data.departmentId,
        };
        const res = await api.post('/users', payload);
        const newUser = res.data?.user || res.data;
        if (newUser && newUser.id) {
          atomicCache.addItem(queryClient, ['users'], newUser);
        } else {
          queryClient.invalidateQueries({ queryKey: ['users'] });
        }
        toast.success("Usuário cadastrado com sucesso!");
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
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {user ? "Editar Usuário" : "Novo Usuário"}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Preencha os dados cadastrais, perfil de acesso e setor do usuário.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">
              Nome <span className="text-destructive ml-0.5">*</span>
            </Label>
            <Input id="name" placeholder="João da Silva" {...register("name")} />
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email">
              E-mail <span className="text-destructive ml-0.5">*</span>
            </Label>
            <Input id="email" type="email" placeholder="nome@serrana.com.br" {...register("email")} />
            {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>
                Perfil de Acesso <span className="text-destructive ml-0.5">*</span>
              </Label>
              <Select
                value={profileIdValue}
                onValueChange={(val) => setValue("profileId", val, { shouldValidate: true })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o perfil" />
                </SelectTrigger>
                <SelectContent>
                  {availableProfiles.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.profileId && <p className="text-xs text-destructive">{errors.profileId.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label>
                Setor <span className="text-destructive ml-0.5">*</span>
              </Label>
              <Select
                value={departmentIdValue}
                onValueChange={(val) => setValue("departmentId", val, { shouldValidate: true })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o setor" />
                </SelectTrigger>
                <SelectContent>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.departmentId && <p className="text-xs text-destructive">{errors.departmentId.message}</p>}
            </div>
          </div>

          {user && (
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={statusValue}
                onValueChange={(val: 'ACTIVE' | 'INACTIVE') => setValue("status", val)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Ativo</SelectItem>
                  <SelectItem value="INACTIVE">Inativo</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          <DialogFooter className="gap-3 pt-4 border-t mt-2 flex flex-row justify-end">
            <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
