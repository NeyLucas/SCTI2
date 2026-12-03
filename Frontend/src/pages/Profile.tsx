import React, { useRef, useState } from "react";
import { User, Mail, LogOut, Upload, Briefcase } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/store/useAuth";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { getAvatarColor, getAvatarUrl } from "@/lib/utils";
import { toast } from "sonner";
import { useAllPermissions } from "@/hooks/usePermissions";
import { useAsyncAction } from "@/hooks/useAsyncAction";

export function Profile() {
  const { user, logout, updateUser } = useAuth();
  const { profile, department } = useAllPermissions();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const [name, setName] = useState(user?.name || "");

  const uploadPhotoAction = useAsyncAction(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const formData = new FormData();
        formData.append("avatar", file);
        const { data } = await api.patch("/auth/me", formData, {
          headers: {
            'Content-Type': undefined
          }
        });
        
        if (data.user && user) {
          updateUser(data.user);
          toast.success("Foto atualizada com sucesso!");
        }
      } catch (err) {
        toast.error((err as any)?.response?.data?.error || "Erro ao atualizar foto.");
      } finally {
        e.target.value = "";
      }
    }
  });

  const updateProfileAction = useAsyncAction(async () => {
    try {
      const { data } = await api.patch("/auth/me", { name });
      if (data.user && user) {
        updateUser(data.user);
        toast.success("Perfil atualizado com sucesso!");
      }
    } catch (err) {
      toast.error("Erro ao atualizar perfil.");
    }
  });

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) =>
    uploadPhotoAction.execute(e);

  const handleUpdateProfile = () => updateProfileAction.execute();

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Meu Perfil</h1>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-start gap-6 pb-6">
          <div className="flex flex-col items-center gap-3">
            <Avatar className="w-20 h-20 border border-border">
              <AvatarImage src={getAvatarUrl(user?.avatar)} loading="eager" className="object-cover" />
              <AvatarFallback className={`${getAvatarColor(user?.name || '')} text-white font-bold text-4xl`}>
                {user?.name?.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <input 
              type="file" 
              accept="image/*" 
              className="hidden" 
              ref={fileInputRef} 
              onChange={handlePhotoUpload} 
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              loading={uploadPhotoAction.isLoading}
              loadingText="Enviando..."
            >
              <Upload className="w-4 h-4 mr-2" />
              Enviar Foto
            </Button>
          </div>
          <div className="pt-2 space-y-1">
            <CardTitle className="text-2xl">{user?.name}</CardTitle>
            <CardDescription className="text-base">{profile?.name || user?.profile?.name || user?.role}</CardDescription>
            {(department?.name || user?.department?.name) && (
              <p className="text-xs text-muted-foreground flex items-center gap-1.5 pt-0.5">
                <Briefcase className="w-3.5 h-3.5" />
                Setor: {department?.name || user?.department?.name}
              </p>
            )}
          </div>
        </CardHeader>
        
        <CardContent className="space-y-6 pt-6 border-t border-border">
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-foreground">Informações Básicas</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="name">Nome Completo <span className="text-destructive ml-0.5">*</span></Label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input id="name" value={name} onChange={e => setName(e.target.value)} className="pl-10" />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="email">E-mail</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input id="email" defaultValue={user?.email} className="pl-10" disabled />
                </div>
              </div>
            </div>
            <Button
              onClick={handleUpdateProfile}
              disabled={name === user?.name}
              loading={updateProfileAction.isLoading}
              loadingText="Salvando..."
            >
              Atualizar Dados
            </Button>
          </div>
          
          <div className="border-t border-border pt-6">
            <Button variant="destructive" onClick={handleLogout} className="w-full sm:w-auto">
              <LogOut className="w-4 h-4 mr-2" />
              Sair da Aplicação
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
