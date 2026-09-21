import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Save, Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { isValidEmail, isValidPhoneOrRamal, maskPhone } from "@/lib/masks";

export function IdentitySettings({ canEdit = true }: { canEdit?: boolean }) {
  const [companyName, setCompanyName] = useState('SCTI - Serrana');
  const [supportEmail, setSupportEmail] = useState('ti@serrana.com.br');
  const [phone, setPhone] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [faviconUrl, setFaviconUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const res = await fetch('http://localhost:3000/api/settings?keys=COMPANY_NAME,SUPPORT_EMAIL,SUPPORT_PHONE,BRAND_LOGO,BRAND_FAVICON', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) {
        const data = await res.json();
        data.forEach((s: any) => {
          if (s.key === 'COMPANY_NAME') setCompanyName(s.value);
          if (s.key === 'SUPPORT_EMAIL') setSupportEmail(s.value);
          if (s.key === 'SUPPORT_PHONE') setPhone(s.value);
          if (s.key === 'BRAND_LOGO') setLogoUrl(s.value);
          if (s.key === 'BRAND_FAVICON') setFaviconUrl(s.value);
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

  const handleSave = async () => {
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

    setIsLoading(true);
    try {
      const settingsToSave = [
        { key: 'COMPANY_NAME', value: companyName.trim() },
        { key: 'SUPPORT_EMAIL', value: supportEmail.trim() },
        { key: 'SUPPORT_PHONE', value: phone.trim() }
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
        toast.success("Identidade salva com sucesso!");
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || "Erro ao salvar identidade.");
      }
    } catch (e) {
      toast.error("Erro de comunicação com servidor.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, key: string) => {
    if (!e.target.files || e.target.files.length === 0) return;
    
    const file = e.target.files[0];
    const formData = new FormData();
    formData.append('file', file);
    formData.append('key', key);

    try {
      const res = await fetch('http://localhost:3000/api/settings/brand-upload', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: formData
      });
      
      if (res.ok) {
        const data = await res.json();
        toast.success("Imagem atualizada com sucesso!");
        if (key === 'BRAND_LOGO') setLogoUrl(data.url);
        if (key === 'BRAND_FAVICON') setFaviconUrl(data.url);
      } else {
        toast.error("Erro no upload da imagem.");
      }
    } catch (err) {
      toast.error("Erro de comunicação no upload.");
    }
  };

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Dados Principais</CardTitle>
          <CardDescription>Defina os dados da empresa exibidos nos relatórios e menus.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="companyName">Nome do Sistema / Empresa</Label>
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
            <Button onClick={handleSave} disabled={isLoading} className="mt-2">
              <Save className="w-4 h-4 mr-2" /> 
              {isLoading ? "Salvando..." : "Salvar Alterações"}
            </Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recursos Visuais</CardTitle>
          <CardDescription>Logotipo principal e Favicon (ícone da aba do navegador).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-start gap-6">
            <div className="flex-1 space-y-2">
              <Label>Logo Principal</Label>
              <p className="text-sm text-muted-foreground">Usada no menu lateral. (Recomendado: PNG fundo transparente, máx 2MB).</p>
              {canEdit && <Input type="file" accept="image/*" onChange={(e) => handleFileUpload(e, 'BRAND_LOGO')} />}
            </div>
            {logoUrl ? (
              <div className="w-32 h-16 rounded-md bg-muted flex items-center justify-center p-2 border">
                <img src={`http://localhost:3000${logoUrl}`} alt="Logo" className="max-h-full max-w-full object-contain" />
              </div>
            ) : (
              <div className="w-32 h-16 rounded-md bg-muted flex items-center justify-center border border-dashed">
                <ImageIcon className="w-6 h-6 text-muted-foreground/50" />
              </div>
            )}
          </div>

          <div className="flex items-start gap-6 pt-4 border-t">
            <div className="flex-1 space-y-2">
              <Label>Favicon</Label>
              <p className="text-sm text-muted-foreground">Ícone pequeno exibido na aba do navegador. (Recomendado: ICO ou PNG 32x32).</p>
              {canEdit && <Input type="file" accept="image/*" onChange={(e) => handleFileUpload(e, 'BRAND_FAVICON')} />}
            </div>
            {faviconUrl ? (
              <div className="w-12 h-12 rounded-md bg-muted flex items-center justify-center p-2 border">
                <img src={`http://localhost:3000${faviconUrl}`} alt="Favicon" className="max-h-full max-w-full object-contain" />
              </div>
            ) : (
              <div className="w-12 h-12 rounded-md bg-muted flex items-center justify-center border border-dashed">
                <ImageIcon className="w-5 h-5 text-muted-foreground/50" />
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
