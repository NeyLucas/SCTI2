import React, { useState, useEffect, useMemo, Suspense } from "react";
import { Settings as SettingsIcon, Shield, LayoutGrid, ShieldAlert, Activity } from "lucide-react";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import AnimatedTabs from "@/components/ui/animated-tabs";
import { usePermissions } from "@/hooks/usePermissions";
import { RouteLoader } from "@/components/common/RouteLoader";
import { lazyNamed } from "@/lib/lazyNamed";

const PermissionMatrix = lazyNamed(() => import("@/components/settings/PermissionMatrix"), "PermissionMatrix");
const BaseRegisters = lazyNamed(() => import("@/components/settings/BaseRegisters"), "BaseRegisters");
const IdentitySettings = lazyNamed(() => import("@/components/settings/IdentitySettings"), "IdentitySettings");
const PolicySettings = lazyNamed(() => import("@/components/settings/PolicySettings"), "PolicySettings");
const DiagnosticSettings = lazyNamed(() => import("@/components/settings/DiagnosticSettings"), "DiagnosticSettings");
const NotificationSettings = lazyNamed(() => import("@/components/settings/NotificationSettings"), "NotificationSettings");

export function Settings() {
  const { canView: canViewIdentity, canEdit: canEditIdentity } = usePermissions("settings_identity");
  const { canView: canViewPolicies, canEdit: canEditPolicies } = usePermissions("settings_policies");
  const { canView: canViewDiagnostic } = usePermissions("settings_diagnostic");
  const { canView: canViewRBAC } = usePermissions("settings");
  const { canView: canViewBaseRegisters } = usePermissions("base_registers");
  const { canView: canViewDepartments } = usePermissions("departments");
  const { canView: canViewBranches } = usePermissions("branches");
  const { canView: canViewCategories } = usePermissions("base_categories");
  const { canView: canViewPriority } = usePermissions("priority_management");

  const showBaseRegisters =
    canViewBaseRegisters ||
    canViewDepartments ||
    canViewBranches ||
    canViewCategories ||
    canViewPriority;

  const settingsTabs = useMemo(
    () => [
      { id: "geral", label: "Geral", icon: <SettingsIcon className="w-4 h-4" /> },
      ...(canViewPolicies ? [{ id: "politicas", label: "Políticas", icon: <Shield className="w-4 h-4" /> }] : []),
      ...(canViewRBAC ? [{ id: "permissions", label: "Controle de Acessos", icon: <ShieldAlert className="w-4 h-4" /> }] : []),
      ...(showBaseRegisters ? [{ id: "base_registers", label: "Cadastros Base", icon: <LayoutGrid className="w-4 h-4" /> }] : []),
      ...(canViewDiagnostic ? [{ id: "diagnostic", label: "Diagnóstico", icon: <Activity className="w-4 h-4" /> }] : []),
    ],
    [canViewPolicies, canViewRBAC, showBaseRegisters, canViewDiagnostic]
  );

  const [activeTab, setActiveTab] = useState("geral");

  useEffect(() => {
    if (settingsTabs.length > 0 && !settingsTabs.some((t) => t.id === activeTab)) {
      setActiveTab(settingsTabs[0].id);
    }
  }, [settingsTabs, activeTab]);

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Configurações Gerais</h1>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="mb-6 overflow-x-hidden">
          <AnimatedTabs
            tabs={settingsTabs}
            activeTab={activeTab}
            onChange={setActiveTab}
            variant="underline"
            layoutId="settings-nav-tabs"
          />
        </div>

        <TabsContent value="geral" className="space-y-6 animate-in fade-in duration-300">
          <Suspense fallback={<RouteLoader compact />}>
            {canViewIdentity && (
              <IdentitySettings canEdit={canEditIdentity} />
            )}
            <NotificationSettings />
          </Suspense>
        </TabsContent>

        {canViewPolicies && (
          <TabsContent value="politicas" className="animate-in fade-in duration-300">
            <Suspense fallback={<RouteLoader compact />}>
              <PolicySettings canEdit={canEditPolicies} />
            </Suspense>
          </TabsContent>
        )}

        {canViewRBAC && (
          <TabsContent value="permissions" className="m-0 mt-6">
            <Suspense fallback={<RouteLoader compact />}>
              <PermissionMatrix />
            </Suspense>
          </TabsContent>
        )}

        {showBaseRegisters && (
          <TabsContent value="base_registers" className="m-0 mt-6">
            <Suspense fallback={<RouteLoader compact />}>
              <BaseRegisters />
            </Suspense>
          </TabsContent>
        )}

        {canViewDiagnostic && (
          <TabsContent value="diagnostic" className="animate-in fade-in duration-300">
            <Suspense fallback={<RouteLoader compact />}>
              <DiagnosticSettings />
            </Suspense>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
