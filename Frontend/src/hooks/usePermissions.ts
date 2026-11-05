import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/store/useAuth";
import { fetchRbacMatrix } from "@/lib/rbac";

export type ResourceAction = "view" | "create" | "edit" | "delete";

export function useAllPermissions() {
  const { user } = useAuth();

  const { data: rbacMatrix, isLoading } = useQuery({
    queryKey: ['settings', 'RBAC_MATRIX'],
    queryFn: fetchRbacMatrix,
    staleTime: 5 * 60 * 1000,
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
