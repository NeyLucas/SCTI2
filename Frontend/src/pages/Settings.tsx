import { Save, Settings as SettingsIcon, Shield, Palette } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export function Settings() {
  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-4xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Configurações Gerais</h1>
        <p className="text-muted-foreground mt-2">Parametrização do sistema Central TI.</p>
      </div>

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
             <div className="grid gap-2">
              <Label htmlFor="sessionTimeout">Timeout da Sessão (Minutos)</Label>
              <Input id="sessionTimeout" type="number" defaultValue="60" />
            </div>
             <Button variant="outline" className="mt-2">Atualizar Políticas</Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
