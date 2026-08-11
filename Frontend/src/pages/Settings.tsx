import React, { useState, useEffect } from "react";
import { Save, Settings as SettingsIcon, Shield, Package, LayoutGrid, ShieldAlert, KeyRound } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PermissionMatrix } from "@/components/settings/PermissionMatrix";
import { BaseRegisters } from "@/components/settings/BaseRegisters";
import { usePermissions } from "@/hooks/usePermissions";
import { motion, AnimatePresence } from "framer-motion";

export function Settings() {
  const [categories, setCategories] = useState<any[]>([]);
  const [mobileCategory, setMobileCategory] = useState("");
  const [tabletCategory, setTabletCategory] = useState("");
  const [collectorCategory, setCollectorCategory] = useState("");
  const [notebookCategory, setNotebookCategory] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [enableTimeout, setEnableTimeout] = useState(true);

  const { canView: canViewRBAC } = usePermissions("settings");
  const { canView: canViewBaseRegisters } = usePermissions("base_registers");
  const { canView: canViewInventoryIntegration } = usePermissions("inventory_integration");

  useEffect(() => {
    fetchCategories();
    fetchSettings();
  }, []);

  const fetchCategories = async () => {
    try {
      const res = await fetch('http://localhost:3000/api/inventory/categories');
      if (res.ok) {
        const data = await res.json();
        setCategories(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchSettings = async () => {
    try {
      const res = await fetch('http://localhost:3000/api/settings?keys=INVENTORY_CATEGORY_MOBILE,INVENTORY_CATEGORY_TABLET,INVENTORY_CATEGORY_COLLECTOR,INVENTORY_CATEGORY_NOTEBOOK');
      if (res.ok) {
        const data = await res.json();
        data.forEach((s: any) => {
          if (s.key === 'INVENTORY_CATEGORY_MOBILE') setMobileCategory(s.value);
          if (s.key === 'INVENTORY_CATEGORY_TABLET') setTabletCategory(s.value);
          if (s.key === 'INVENTORY_CATEGORY_COLLECTOR') setCollectorCategory(s.value);
          if (s.key === 'INVENTORY_CATEGORY_NOTEBOOK') setNotebookCategory(s.value);
        });
      }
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
        { key: 'INVENTORY_CATEGORY_NOTEBOOK', value: notebookCategory }
      ];
      const res = await fetch('http://localhost:3000/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: settingsToSave })
      });
      if (res.ok) {
        toast.success("Configurações de inventário salvas com sucesso!");
      } else {
        toast.error("Erro ao salvar configurações.");
      }
    } catch (e) {
      toast.error("Erro na comunicação com o servidor.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-4xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Configurações Gerais</h1>
        <p className="text-muted-foreground mt-2">Parametrização do sistema Central TI.</p>
      </div>

      <Tabs defaultValue="geral" className="w-full">
        <TabsList className="mb-6 bg-transparent h-auto p-0 gap-6 border-b rounded-none w-full justify-start overflow-x-auto">
          <TabsTrigger 
            value="geral" 
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-2 py-3"
          >
            <SettingsIcon className="w-4 h-4 mr-2" />
            Parâmetros Gerais
          </TabsTrigger>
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
          {canViewBaseRegisters && (
            <TabsTrigger 
              value="base_registers"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-2 py-3"
            >
              <LayoutGrid className="w-4 h-4 mr-2" />
              Cadastros Base
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="geral" className="animate-in fade-in duration-300">
          <div className="grid gap-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <SettingsIcon className="w-5 h-5 text-primary" />
              <CardTitle>Identidade da Empresa</CardTitle>
            </div>
            <CardDescription>Defina os dados da empresa exibidos nos relatórios.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="companyName">Nome da Empresa</Label>
              <Input id="companyName" defaultValue="Serrana Distribuidora" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="supportEmail">E-mail Padrão de Suporte</Label>
              <Input id="supportEmail" type="email" defaultValue="ti@serrana.com.br" />
            </div>
            <Button className="mt-2"><Save className="w-4 h-4 mr-2" /> Salvar Alterações</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-primary" />
              <CardTitle>Segurança Padrão</CardTitle>
            </div>
            <CardDescription>Regras e configurações globais de segurança.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
             <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Timeout da Sessão</Label>
                  <p className="text-sm text-muted-foreground">Desconectar usuários inativos automaticamente.</p>
                </div>
                <Switch id="enableTimeout" checked={enableTimeout} onCheckedChange={setEnableTimeout} />
             </div>
             <AnimatePresence>
               {enableTimeout && (
                 <motion.div
                   initial={{ opacity: 0, height: 0 }}
                   animate={{ opacity: 1, height: "auto" }}
                   exit={{ opacity: 0, height: 0 }}
                   transition={{ duration: 0.3, ease: "easeInOut" }}
                   className="overflow-hidden"
                 >
                   <div className="pt-4 space-y-4">
                     <div className="grid gap-2">
                      <Label htmlFor="sessionTimeout" className="text-muted-foreground">Tempo limite (Minutos)</Label>
                      <Input id="sessionTimeout" type="number" defaultValue="60" />
                     </div>
                     <Button variant="outline">Atualizar Políticas</Button>
                   </div>
                 </motion.div>
               )}
             </AnimatePresence>
          </CardContent>
        </Card>
        </div>
        </TabsContent>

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
                </div>
                <Button 
                  onClick={handleSaveInventorySettings} 
                  disabled={isLoading}
                  className="w-full md:w-auto"
                >
                  <Save className="w-4 h-4 mr-2" />
                  Salvar Integração
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        )}

          {canViewRBAC && (
            <TabsContent value="permissions" className="m-0 mt-6">
              <PermissionMatrix />
            </TabsContent>
          )}

          {canViewBaseRegisters && (
            <TabsContent value="base_registers" className="m-0 mt-6">
              <BaseRegisters />
            </TabsContent>
          )}
        </Tabs>
    </div>
  );
}
