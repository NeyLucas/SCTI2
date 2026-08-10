import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/store/useAuth";

export type ResourceAction = "view" | "create" | "edit" | "delete";

export function usePermissions(resource: string) {
  const { user } = useAuth();

  const { data: rbacMatrix, isLoading } = useQuery({
    queryKey: ['settings', 'RBAC_MATRIX'],
    queryFn: async () => {
      const response = await api.get('/settings?keys=RBAC_MATRIX');
      const setting = response.data.find((s: any) => s.key === 'RBAC_MATRIX');
      if (setting && setting.value) {
        try {
          return JSON.parse(setting.value);
        } catch {
          return null;
        }
      }
      return null;
    },
    staleTime: Infinity, // Mantém no cache infinitamente até que a configuração seja alterada
  });

  // Administrador Global tem acesso imediato e total a tudo.
  if (user?.isAdmin) {
    return {
      canView: true,
      canCreate: true,
      canEdit: true,
      canDelete: true,
      isLoading: false
    };
  }

  // Se estiver carregando ou não houver matriz, bloquear acesso preventivamente.
  if (isLoading || !rbacMatrix || !user?.role) {
    return {
      canView: false,
      canCreate: false,
      canEdit: false,
      canDelete: false,
      isLoading: true
    };
  }

  const rolePermissions = rbacMatrix[user.role] || {};
  const resourcePermissions = rolePermissions[resource] || [];

  return {
    canView: resourcePermissions.includes("view"),
    canCreate: resourcePermissions.includes("create"),
    canEdit: resourcePermissions.includes("edit"),
    canDelete: resourcePermissions.includes("delete"),
    isLoading: false
  };
}
