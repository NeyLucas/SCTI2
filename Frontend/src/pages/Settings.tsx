import React from "react";
import { Settings as SettingsIcon, Shield, LayoutGrid, ShieldAlert, Activity } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PermissionMatrix } from "@/components/settings/PermissionMatrix";
import { BaseRegisters } from "@/components/settings/BaseRegisters";
import { IdentitySettings } from "@/components/settings/IdentitySettings";
import { PolicySettings } from "@/components/settings/PolicySettings";
import { DiagnosticSettings } from "@/components/settings/DiagnosticSettings";
import { NotificationSettings } from "@/components/settings/NotificationSettings";
import { usePermissions } from "@/hooks/usePermissions";

export function Settings() {
  const { canView: canViewIdentity, canEdit: canEditIdentity } = usePermissions("settings_identity");
  const { canView: canViewPolicies, canEdit: canEditPolicies } = usePermissions("settings_policies");
  const { canView: canViewDiagnostic } = usePermissions("settings_diagnostic");
  const { canView: canViewRBAC } = usePermissions("settings");
  const { canView: canViewBaseRegisters } = usePermissions("base_registers");
  const { canView: canViewBranches } = usePermissions("branches");
  const { canView: canViewPriority } = usePermissions("priority_management");

  const defaultTab = "geral";

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Configurações Gerais</h1>
      </div>

      <Tabs defaultValue={defaultTab} className="w-full">
        <TabsList className="mb-6 bg-transparent h-auto p-0 gap-6 border-b rounded-none w-full justify-start overflow-x-auto">
          <TabsTrigger 
            value="geral" 
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-2 py-3"
          >
            <SettingsIcon className="w-4 h-4 mr-2" />
            Geral
          </TabsTrigger>
          
          {canViewPolicies && (
            <TabsTrigger 
              value="politicas" 
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-2 py-3"
            >
              <Shield className="w-4 h-4 mr-2" />
              Políticas
            </TabsTrigger>
          )}

          {canViewRBAC && (
            <TabsTrigger 
              value="permissions"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-2 py-3"
            >
              <ShieldAlert className="w-4 h-4 mr-2" />
              Controle de Acessos
            </TabsTrigger>
          )}

          {(canViewBaseRegisters || canViewBranches || canViewPriority) && (
            <TabsTrigger 
              value="base_registers"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-2 py-3"
            >
              <LayoutGrid className="w-4 h-4 mr-2" />
              Cadastros Base
            </TabsTrigger>
          )}

          {canViewDiagnostic && (
            <TabsTrigger 
              value="diagnostic" 
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-2 py-3"
            >
              <Activity className="w-4 h-4 mr-2" />
              Diagnóstico
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="geral" className="space-y-6 animate-in fade-in duration-300">
          {canViewIdentity && (
            <IdentitySettings canEdit={canEditIdentity} />
          )}
          <NotificationSettings />
        </TabsContent>

        {canViewPolicies && (
          <TabsContent value="politicas" className="animate-in fade-in duration-300">
            <PolicySettings canEdit={canEditPolicies} />
          </TabsContent>
        )}

        {canViewRBAC && (
          <TabsContent value="permissions" className="m-0 mt-6">
            <PermissionMatrix />
          </TabsContent>
        )}

        {(canViewBaseRegisters || canViewBranches || canViewPriority) && (
          <TabsContent value="base_registers" className="m-0 mt-6">
            <BaseRegisters />
          </TabsContent>
        )}

        {canViewDiagnostic && (
          <TabsContent value="diagnostic" className="animate-in fade-in duration-300">
            <DiagnosticSettings />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
