import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Save, Shield, MessageSquare, HardDrive } from "lucide-react";
import { toast } from "sonner";

export function PolicySettings({ canEdit = true }: { canEdit?: boolean }) {
  const [minPasswordLength, setMinPasswordLength] = useState('6');
  const [defaultPassword, setDefaultPassword] = useState('');
  const [uploadLimitMb, setUploadLimitMb] = useState('5');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const res = await fetch('http://localhost:3000/api/settings?keys=MIN_PASSWORD_LENGTH,DEFAULT_PASSWORD,UPLOAD_LIMIT_MB', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) {
        const data = await res.json();
        data.forEach((s: any) => {
          if (s.key === 'MIN_PASSWORD_LENGTH') setMinPasswordLength(s.value);
          if (s.key === 'DEFAULT_PASSWORD') setDefaultPassword(s.value);
          if (s.key === 'UPLOAD_LIMIT_MB') setUploadLimitMb(s.value);
        });
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSave = async () => {
    const minLen = parseInt(minPasswordLength, 10);
    if (isNaN(minLen) || minLen < 4 || minLen > 64) {
      toast.error("O tamanho mínimo de senha deve ser um número inteiro entre 4 e 64.");
      return;
    }

    const upMb = parseInt(uploadLimitMb, 10);
    if (isNaN(upMb) || upMb < 1 || upMb > 1024) {
      toast.error("O limite de upload deve ser um número inteiro entre 1 e 1024 MB.");
      return;
    }

    if (!defaultPassword || defaultPassword.trim().length < 4) {
      toast.error("A senha padrão provisória deve ter no mínimo 4 caracteres.");
      return;
    }

    setIsLoading(true);
    try {
      const settingsToSave = [
        { key: 'MIN_PASSWORD_LENGTH', value: String(minLen) },
        { key: 'DEFAULT_PASSWORD', value: defaultPassword.trim() },
        { key: 'UPLOAD_LIMIT_MB', value: String(upMb) },
      ];
      const res = await fetch('http://localhost:3000/api/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ settings: settingsToSave })
      });

      if (res.ok) {
        toast.success("Políticas atualizadas com sucesso!");
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || "Erro ao salvar políticas.");
      }
    } catch (e) {
      toast.error("Erro de comunicação com servidor.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="grid gap-6">
      <div className="flex justify-end">
        {canEdit && (
          <Button onClick={handleSave} disabled={isLoading}>
            <Save className="w-4 h-4 mr-2" />
            {isLoading ? "Salvando..." : "Salvar Todas as Políticas"}
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-primary" />
              <CardTitle>Segurança e Sessão</CardTitle>
            </div>
            <CardDescription>Parâmetros de autenticação.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="minPasswordLength">Tamanho mínimo de Senha</Label>
                <Input 
                  id="minPasswordLength" 
                  mask="numeric" 
                  value={minPasswordLength} 
                  onChange={e => setMinPasswordLength(e.target.value)} 
                  disabled={!canEdit} 
                  placeholder="Ex: 6"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="defaultPassword">Senha Padrão</Label>
                <Input 
                  id="defaultPassword" 
                  type="text" 
                  value={defaultPassword} 
                  onChange={e => setDefaultPassword(e.target.value)} 
                  disabled={!canEdit} 
                  placeholder="Ex: padrao123"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <HardDrive className="w-5 h-5 text-primary" />
              <CardTitle>Armazenamento e Uploads</CardTitle>
            </div>
            <CardDescription>Limites aplicados ao módulo de base de conhecimento e arquivos.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="uploadLimitMb">Limite máximo por arquivo (MB)</Label>
              <Input 
                id="uploadLimitMb" 
                mask="numeric" 
                value={uploadLimitMb} 
                onChange={e => setUploadLimitMb(e.target.value)} 
                disabled={!canEdit} 
                placeholder="Ex: 5"
              />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
