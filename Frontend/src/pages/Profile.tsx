import React, { useRef, useState } from "react";
import { User, Mail, ShieldAlert, LogOut, Upload } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/store/useAuth";
import { useNavigate } from "react-router-dom";
import { getAvatarColor } from "@/lib/utils";

export function Profile() {
  const { user, logout, login } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const imageUrl = URL.createObjectURL(file);
      if (user) {
        // Update user auth store with new avatar
        login({
          ...user,
          avatar: imageUrl
        }, useAuth.getState().token || '');
      }
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-3xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Meu Perfil</h1>
        <p className="text-muted-foreground mt-2">Gerencie suas informações e credenciais.</p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-start gap-6 pb-6">
          <div className="flex flex-col items-center gap-3">
            <Avatar className="w-24 h-24 shadow-md border-4 border-background">
              <AvatarImage src={user?.avatar} className="object-cover" />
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
            <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
              <Upload className="w-4 h-4 mr-2" />
              Enviar Foto
            </Button>
          </div>
          <div className="pt-2">
            <CardTitle className="text-2xl">{user?.name}</CardTitle>
            <CardDescription className="text-base">{user?.role} da TI</CardDescription>
          </div>
        </CardHeader>
        
        <CardContent className="space-y-6 pt-6 border-t border-border">
          <div className="space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Informações Básicas</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="name">Nome Completo</Label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input id="name" defaultValue={user?.name} className="pl-10" />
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
            <Button>Atualizar Dados</Button>
          </div>

          <div className="border-t border-border pt-6 space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Segurança</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="currentPwd">Senha Atual</Label>
                <Input id="currentPwd" type="password" placeholder="••••••••" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="newPwd">Nova Senha</Label>
                <Input id="newPwd" type="password" placeholder="••••••••" />
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary">Alterar Senha</Button>
              <Button variant="outline" className="text-destructive border-destructive/20 hover:bg-destructive/10">
                <ShieldAlert className="w-4 h-4 mr-2" />
                Ativar 2FA
              </Button>
            </div>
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
