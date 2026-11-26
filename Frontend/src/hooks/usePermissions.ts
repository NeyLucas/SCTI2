import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/store/useAuth";
import { api } from "@/lib/api";
import type { AccessProfile, Department } from "@/types";

export type ResourceAction = "view" | "create" | "edit" | "delete" | "attach_signed" | "return";

interface MyAccessProfileResponse {
  profile: Pick<
    AccessProfile,
    "id" | "name" | "description" | "isSystemAdmin" | "isSystemDefault" | "permissions"
  >;
  department: Pick<Department, "id" | "name"> | null;
}

export function useAllPermissions() {
  const { user, isAuthenticated } = useAuth();

  const { data, isLoading } = useQuery<MyAccessProfileResponse>({
    queryKey: ["my-access-profile", user?.id, user?.profileId],
    queryFn: async () => {
      const response = await api.get<MyAccessProfileResponse>("/access-profiles/me");
      return response.data;
    },
    enabled: isAuthenticated && !!user?.id,
    staleTime: 60 * 1000,
  });

  const isSystemAdmin = Boolean(data?.profile?.isSystemAdmin);

  const checkPermission = (resource: string, action: ResourceAction): boolean => {
    if (!isAuthenticated || isLoading || !data?.profile) return false;
    if (data.profile.isSystemAdmin === true) return true;
    const resourcePermissions = data.profile.permissions?.[resource] || [];
    return Array.isArray(resourcePermissions) && resourcePermissions.includes(action);
  };

  return {
    checkPermission,
    isSystemAdmin,
    profile: data?.profile || null,
    department: data?.department || null,
    isLoading,
  };
}

export function usePermissions(resource: string) {
  const { checkPermission, isSystemAdmin, isLoading } = useAllPermissions();

  return {
    canView: checkPermission(resource, "view"),
    canCreate: checkPermission(resource, "create"),
    canEdit: checkPermission(resource, "edit"),
    canDelete: checkPermission(resource, "delete"),
    canAttachSigned: checkPermission(resource, "attach_signed"),
    canReturn: checkPermission(resource, "return"),
    isSystemAdmin,
    isLoading,
  };
}
