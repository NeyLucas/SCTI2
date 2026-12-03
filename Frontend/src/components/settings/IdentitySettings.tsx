import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Save, Image as ImageIcon, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { isValidEmail, isValidPhoneOrRamal, maskPhone } from "@/lib/masks";
import { api } from "@/lib/api";
import { getFileUrl } from "@/lib/utils";
import { useSettings } from "@/contexts/SettingsContext";
import { useAsyncAction } from "@/hooks/useAsyncAction";

export function IdentitySettings({ canEdit = true }: { canEdit?: boolean }) {
  const { refreshSettings } = useSettings();
  const [companyName, setCompanyName] = useState('SCTI - Serrana');
  const [supportEmail, setSupportEmail] = useState('ti@serrana.com.br');
  const [phone, setPhone] = useState('');
  const [logoUrl, setLogoUrl] = useState('');

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const res = await api.get('/settings?keys=COMPANY_NAME,SUPPORT_EMAIL,SUPPORT_PHONE,BRAND_LOGO');
      const data = res.data;
      if (Array.isArray(data)) {
        data.forEach((s: any) => {
          if (s.key === 'COMPANY_NAME') setCompanyName(s.value);
          if (s.key === 'SUPPORT_EMAIL') setSupportEmail(s.value);
          if (s.key === 'SUPPORT_PHONE') setPhone(s.value);
          if (s.key === 'BRAND_LOGO') setLogoUrl(s.value);
        });
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handlePhoneBlur = () => {
    if (!phone) return;
    const digits = phone.replace(/\D/g, '');
    // Se o usuário digitou um telefone completo (10 ou 11 dígitos) sem formatação, formata automaticamente
    if (digits.length === 10 || digits.length === 11) {
      setPhone(maskPhone(digits));
    }
  };

  const saveAction = useAsyncAction(async () => {
    if (!companyName || !companyName.trim()) {
      toast.error("O nome do sistema/empresa não pode ser vazio.");
      return;
    }
    if (!isValidEmail(supportEmail)) {
      toast.error("O e-mail de suporte informado é inválido.");
      return;
    }
    if (phone && !isValidPhoneOrRamal(phone)) {
      toast.error("O telefone/ramal informado é inválido. Digite um ramal ou telefone com DDD.");
      return;
    }

    try {
      const settingsToSave = [
        { key: 'COMPANY_NAME', value: companyName.trim() },
        { key: 'SUPPORT_EMAIL', value: supportEmail.trim() },
        { key: 'SUPPORT_PHONE', value: phone.trim() }
      ];
      await api.post('/settings', { settings: settingsToSave });
      await refreshSettings();
      toast.success("Identidade salva com sucesso!");
    } catch (e: any) {
      toast.error(e.response?.data?.error || "Erro ao salvar identidade.");
    }
  });

  const handleSave = () => saveAction.execute();

  const uploadLogoAction = useAsyncAction(async (e: React.ChangeEvent<HTMLInputElement>, key: string) => {
    if (!e.target.files || e.target.files.length === 0) return;
    
    const file = e.target.files[0];
    const formData = new FormData();
    formData.append('file', file);
    formData.append('key', key);

    try {
      const res = await api.post('/settings/brand-upload', formData);
      const data = res.data;
      if (key === 'BRAND_LOGO') setLogoUrl(data.url);
      await refreshSettings();
      toast.success("Imagem atualizada com sucesso!");
    } catch (err: any) {
      toast.error(err.response?.data?.error || "Erro no upload da imagem.");
    } finally {
      e.target.value = '';
    }
  });

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, key: string) =>
    uploadLogoAction.execute(e, key);

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Dados Principais</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="companyName">Nome do Sistema / Empresa <span className="text-destructive ml-0.5">*</span></Label>
            <Input id="companyName" value={companyName} onChange={e => setCompanyName(e.target.value)} disabled={!canEdit} placeholder="Ex: SCTI - Serrana" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="supportEmail">E-mail de Suporte TI</Label>
              <Input id="supportEmail" type="email" value={supportEmail} onChange={e => setSupportEmail(e.target.value)} disabled={!canEdit} placeholder="ti@serrana.com.br" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="phone">Ramal / Telefone</Label>
              <Input 
                id="phone" 
                value={phone} 
                onChange={e => setPhone(e.target.value)} 
                onBlur={handlePhoneBlur}
                disabled={!canEdit} 
                placeholder="(00) 00000-0000 ou 4002"
              />
            </div>
          </div>
          {canEdit && (
            <Button
              onClick={handleSave}
              loading={saveAction.isLoading}
              loadingText="Salvando..."
              className="mt-2"
            >
              <Save className="w-4 h-4 mr-2" /> 
              Salvar Alterações
            </Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recursos Visuais</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-start gap-6">
            <div className="flex-1 space-y-2">
              <Label>Logo Principal</Label>
              {canEdit && (
                <div className="space-y-2">
                  <Input
                    type="file"
                    accept="image/*"
                    disabled={uploadLogoAction.isLoading}
                    onChange={(e) => handleFileUpload(e, 'BRAND_LOGO')}
                  />
                  {uploadLogoAction.isLoading && (
                    <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                      Enviando imagem...
                    </p>
                  )}
                </div>
              )}
            </div>
            {logoUrl ? (
              <div className="w-32 h-16 rounded-md bg-muted flex items-center justify-center p-2 border">
                <img src={getFileUrl(logoUrl)} alt="Logo" className="max-h-full max-w-full object-contain" />
              </div>
            ) : (
              <div className="w-32 h-16 rounded-md bg-muted flex items-center justify-center border border-dashed">
                <ImageIcon className="w-6 h-6 text-muted-foreground/50" />
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
