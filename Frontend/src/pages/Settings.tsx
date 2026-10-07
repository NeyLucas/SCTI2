import React, { useState, useEffect } from "react";
import { Save, Settings as SettingsIcon, Shield, Package, LayoutGrid, ShieldAlert, KeyRound, Activity, Bell } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PermissionMatrix } from "@/components/settings/PermissionMatrix";
import { BaseRegisters } from "@/components/settings/BaseRegisters";
import { IdentitySettings } from "@/components/settings/IdentitySettings";
import { PolicySettings } from "@/components/settings/PolicySettings";
import { DiagnosticSettings } from "@/components/settings/DiagnosticSettings";
import { NotificationSettings } from "@/components/settings/NotificationSettings";
import { usePermissions } from "@/hooks/usePermissions";
import { useAuth } from "@/store/useAuth";
import { api } from "@/lib/api";

export function Settings() {
  const [categories, setCategories] = useState<any[]>([]);
  const [mobileCategory, setMobileCategory] = useState("");
  const [tabletCategory, setTabletCategory] = useState("");
  const [collectorCategory, setCollectorCategory] = useState("");
  const [notebookCategory, setNotebookCategory] = useState("");
  const [pcCategory, setPcCategory] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const { canView: canViewIdentity, canEdit: canEditIdentity } = usePermissions("settings_identity");
  const { canView: canViewPolicies, canEdit: canEditPolicies } = usePermissions("settings_policies");
  const { canView: canViewDiagnostic } = usePermissions("settings_diagnostic");
  const { canView: canViewRBAC } = usePermissions("settings");
  const { canView: canViewBaseRegisters } = usePermissions("base_registers");
  const { canView: canViewBranches } = usePermissions("branches");
  const { canView: canViewPriority } = usePermissions("priority_management");
  const { canView: canViewInventoryIntegration, canEdit: canEditInventoryIntegration } = usePermissions("inventory_integration");
  const { user } = useAuth();
  // We'll rely on the backend strictly for the Diagnostics tab, but we can show the tab if they might be global admin
  // Actually, we'll just show it to everyone, and the component handles 'Acesso Negado' 
  // or we can check localStorage here if needed. We'll show the tab unconditionally.

  useEffect(() => {
    fetchCategories();
    fetchSettings();
  }, []);

  const fetchCategories = async () => {
    try {
      const res = await api.get('/inventory/categories');
      setCategories(res.data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchSettings = async () => {
    try {
      const res = await api.get('/settings?keys=INVENTORY_CATEGORY_MOBILE,INVENTORY_CATEGORY_TABLET,INVENTORY_CATEGORY_COLLECTOR,INVENTORY_CATEGORY_NOTEBOOK,INVENTORY_CATEGORY_PC');
      res.data.forEach((s: any) => {
        if (s.key === 'INVENTORY_CATEGORY_MOBILE') setMobileCategory(s.value);
        if (s.key === 'INVENTORY_CATEGORY_TABLET') setTabletCategory(s.value);
        if (s.key === 'INVENTORY_CATEGORY_COLLECTOR') setCollectorCategory(s.value);
        if (s.key === 'INVENTORY_CATEGORY_NOTEBOOK') setNotebookCategory(s.value);
        if (s.key === 'INVENTORY_CATEGORY_PC') setPcCategory(s.value);
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveInventorySettings = async () => {
    setIsLoading(true);
    try {
      const settingsToSave = [
        { key: 'INVENTORY_CATEGORY_MOBILE', value: mobileCategory },
        { key: 'INVENTORY_CATEGORY_TABLET', value: tabletCategory },
        { key: 'INVENTORY_CATEGORY_COLLECTOR', value: collectorCategory },
        { key: 'INVENTORY_CATEGORY_NOTEBOOK', value: notebookCategory },
        { key: 'INVENTORY_CATEGORY_PC', value: pcCategory }
      ];
      await api.post('/settings', { settings: settingsToSave });
      toast.success("Configurações de inventário salvas com sucesso!");
    } catch (e) {
      toast.error("Erro ao salvar configurações ou na comunicação com o servidor.");
    } finally {
      setIsLoading(false);
    }
  };

  const defaultTab = canViewIdentity 
    ? "geral" 
    : canViewPolicies 
    ? "politicas" 
    : canViewInventoryIntegration 
    ? "inventario" 
    : canViewRBAC 
    ? "permissions" 
    : (canViewBaseRegisters || canViewBranches || canViewPriority) 
    ? "base_registers" 
    : canViewDiagnostic 
    ? "diagnostic" 
    : "notificacoes";

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-4xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Configurações Gerais</h1>
        <p className="text-muted-foreground mt-2">Parametrização do sistema SCTI - Serrana.</p>
      </div>

      <Tabs defaultValue={defaultTab} className="w-full">
        <TabsList className="mb-6 bg-transparent h-auto p-0 gap-6 border-b rounded-none w-full justify-start overflow-x-auto">
          {canViewIdentity && (
            <TabsTrigger 
              value="geral" 
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-2 py-3"
            >
              <SettingsIcon className="w-4 h-4 mr-2" />
              Identidade
            </TabsTrigger>
          )}
          
          {canViewPolicies && (
            <TabsTrigger 
              value="politicas" 
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-2 py-3"
            >
              <Shield className="w-4 h-4 mr-2" />
              Políticas
            </TabsTrigger>
          )}

          {canViewInventoryIntegration && (
            <TabsTrigger 
              value="inventario"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-2 py-3"
            >
              <Package className="w-4 h-4 mr-2" />
              Inventário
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

          <TabsTrigger 
            value="notificacoes" 
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-2 py-3"
          >
            <Bell className="w-4 h-4 mr-2" />
            Notificações
          </TabsTrigger>
        </TabsList>

        <TabsContent value="notificacoes" className="animate-in fade-in duration-300">
          <NotificationSettings />
        </TabsContent>

        {canViewIdentity && (
          <TabsContent value="geral" className="animate-in fade-in duration-300">
            <IdentitySettings canEdit={canEditIdentity} />
          </TabsContent>
        )}

        {canViewPolicies && (
          <TabsContent value="politicas" className="animate-in fade-in duration-300">
            <PolicySettings canEdit={canEditPolicies} />
          </TabsContent>
        )}

        {canViewInventoryIntegration && (
          <TabsContent value="inventario" className="animate-in fade-in duration-300">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Package className="w-5 h-5 text-primary" />
                  <CardTitle>Integração de Inventário</CardTitle>
                </div>
                <CardDescription>
                  Vincule as categorias do inventário aos respectivos módulos de dispositivos para funcionamento correto das listagens de estoque.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="grid gap-2">
                    <Label>Categoria para Dispositivos Móveis (Celulares)</Label>
                    <Select value={mobileCategory} onValueChange={setMobileCategory}>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione..." />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map(c => (
                          <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label>Categoria para Dispositivos Móveis (Tablets)</Label>
                    <Select value={tabletCategory} onValueChange={setTabletCategory}>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione..." />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map(c => (
                          <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label>Categoria para Coletores</Label>
                    <Select value={collectorCategory} onValueChange={setCollectorCategory}>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione..." />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map(c => (
                          <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label>Categoria para Notebooks</Label>
                    <Select value={notebookCategory} onValueChange={setNotebookCategory}>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione..." />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map(c => (
                          <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label>Categoria para Computadores (PCs)</Label>
                    <Select value={pcCategory} onValueChange={setPcCategory}>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione..." />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map(c => (
                          <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                {canEditInventoryIntegration && (
                  <Button 
                    onClick={handleSaveInventorySettings} 
                    disabled={isLoading}
                    className="w-full md:w-auto"
                  >
                    <Save className="w-4 h-4 mr-2" />
                    Salvar Integração
                  </Button>
                )}
              </CardContent>
            </Card>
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
