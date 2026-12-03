import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Save, Shield, MessageSquare, HardDrive } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useAsyncAction } from "@/hooks/useAsyncAction";

export function PolicySettings({ canEdit = true }: { canEdit?: boolean }) {
  const [minPasswordLength, setMinPasswordLength] = useState('6');
  const [defaultPassword, setDefaultPassword] = useState('');
  const [uploadLimitMb, setUploadLimitMb] = useState('5');

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const res = await api.get('/settings?keys=MIN_PASSWORD_LENGTH,DEFAULT_PASSWORD,UPLOAD_LIMIT_MB');
      const data = res.data;
      if (Array.isArray(data)) {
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

  const saveAction = useAsyncAction(async () => {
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

    try {
      const settingsToSave = [
        { key: 'MIN_PASSWORD_LENGTH', value: String(minLen) },
        { key: 'DEFAULT_PASSWORD', value: defaultPassword.trim() },
        { key: 'UPLOAD_LIMIT_MB', value: String(upMb) },
      ];
      await api.post('/settings', { settings: settingsToSave });
      toast.success("Políticas atualizadas com sucesso!");
    } catch (e: any) {
      toast.error(e.response?.data?.error || "Erro ao salvar políticas.");
    }
  });

  const handleSave = () => saveAction.execute();

  return (
    <div className="grid gap-6">
      <div className="flex justify-end">
        {canEdit && (
          <Button
            onClick={handleSave}
            loading={saveAction.isLoading}
            loadingText="Salvando..."
          >
            <Save className="w-4 h-4 mr-2" />
            Salvar Todas as Políticas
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
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="minPasswordLength">Tamanho Mínimo de Senha <span className="text-destructive ml-0.5">*</span></Label>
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
                <Label htmlFor="defaultPassword">Senha Padrão <span className="text-destructive ml-0.5">*</span></Label>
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
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="uploadLimitMb">Limite por Arquivo <span className="text-destructive ml-0.5">*</span></Label>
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
