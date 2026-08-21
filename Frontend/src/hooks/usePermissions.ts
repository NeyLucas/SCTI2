import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/store/useAuth";

export type ResourceAction = "view" | "create" | "edit" | "delete";

export function useAllPermissions() {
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
    staleTime: Infinity,
  });

  const checkPermission = (resource: string, action: ResourceAction): boolean => {
    if (user?.role === 'ADMIN' || user?.isAdmin) return true;
    if (isLoading || !rbacMatrix || !user?.role) return false;

    const rolePermissions = rbacMatrix[user.role] || {};
    const resourcePermissions = rolePermissions[resource] || [];
    return resourcePermissions.includes(action);
  };

  return {
    checkPermission,
    isLoading
  };
}

export function usePermissions(resource: string) {
  const { checkPermission, isLoading } = useAllPermissions();

  return {
    canView: checkPermission(resource, "view"),
    canCreate: checkPermission(resource, "create"),
    canEdit: checkPermission(resource, "edit"),
    canDelete: checkPermission(resource, "delete"),
    isLoading
  };
}
