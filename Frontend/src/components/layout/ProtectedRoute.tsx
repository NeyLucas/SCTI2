import { ReactNode } from "react";
import { usePermissions, ResourceAction } from "@/hooks/usePermissions";
import { Loader2, ShieldAlert } from "lucide-react";

interface ProtectedRouteProps {
  children: ReactNode;
  resource: string;
  action?: ResourceAction;
}

export function ProtectedRoute({ children, resource, action = "view" }: ProtectedRouteProps) {
  const { canView, canCreate, canEdit, canDelete, isLoading } = usePermissions(resource);

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[50vh]">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  let hasAccess = false;
  switch (action) {
    case "view":
      hasAccess = canView;
      break;
    case "create":
      hasAccess = canCreate;
      break;
    case "edit":
      hasAccess = canEdit;
      break;
    case "delete":
      hasAccess = canDelete;
      break;
  }

  if (!hasAccess) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-[60vh] space-y-4 p-8 text-center animate-in fade-in duration-500">
        <div className="w-20 h-20 bg-destructive/10 rounded-full flex items-center justify-center mb-4">
          <ShieldAlert className="w-10 h-10 text-destructive" />
        </div>
        <h2 className="text-2xl md:text-3xl font-bold text-foreground tracking-tight">Acesso Restrito</h2>
        <p className="text-muted-foreground max-w-md">
          Seu nível de acesso não permite visualizar este módulo. Se você acha que isso é um erro, contate o administrador do sistema.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
