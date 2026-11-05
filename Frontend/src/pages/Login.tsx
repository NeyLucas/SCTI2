import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Server, Lock, Mail, Moon, Sun, Eye, EyeOff, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

import { useAuth } from "@/store/useAuth";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTheme } from "@/components/theme-provider";
import { toast } from "sonner";
import { useSettings } from "@/contexts/SettingsContext";
import { getFileUrl } from "@/lib/utils";

const loginSchema = z.object({
  email: z.string().email("E-mail inválido"),
  password: z.string().min(1, "A senha é obrigatória"),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "A senha atual é obrigatória"),
  newPassword: z.string().min(1, "Insira a nova senha"),
  confirmPassword: z.string().min(1, "A confirmação de senha é obrigatória"),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "As senhas não coincidem",
  path: ["confirmPassword"],
});

type LoginForm = z.infer<typeof loginSchema>;
type ChangePasswordForm = z.infer<typeof changePasswordSchema>;

const setupSchema = z.object({
  name: z.string().min(2, "O nome é obrigatório"),
  email: z.string().email("E-mail inválido"),
  newPassword: z.string().min(1, "A nova senha é obrigatória"),
  confirmPassword: z.string().min(1, "A confirmação de senha é obrigatória"),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "As senhas não coincidem",
  path: ["confirmPassword"],
});

type SetupForm = z.infer<typeof setupSchema>;

type PendingAuth = {
  user: any;
  token: string;
} | null;

export function Login() {
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const navigate = useNavigate();
  const { login } = useAuth();
  const { setTheme, theme } = useTheme();
  const { companyName, brandLogo } = useSettings();

  const [pendingAuth, setPendingAuth] = useState<PendingAuth>(null);
  const [rememberMe, setRememberMe] = useState(true);
  const [requiresSetup, setRequiresSetup] = useState(false);

  useEffect(() => {
    const checkSetup = async () => {
      try {
        const res = await api.get('/auth/setup-status');
        setRequiresSetup(res.data.requiresSetup);
      } catch (e) {
        console.error("Erro ao verificar status de setup", e);
      }
    };
    checkSetup();
  }, []);

  const {
    register: registerSetup,
    handleSubmit: handleSubmitSetup,
    formState: { errors: errorsSetup }
  } = useForm<SetupForm>({
    resolver: zodResolver(setupSchema),
  });

  const onSetupSubmit = async (data: SetupForm) => {
    setIsLoading(true);
    try {
      const response = await api.post('/auth/setup', {
        name: data.name,
        email: data.email,
        newPassword: data.newPassword,
      });

      const { user, token } = response.data;

      toast.success("Sistema configurado com sucesso!");
      login({ ...user, avatar: '' }, token, rememberMe);
      navigate("/");
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || "Erro ao configurar sistema";
      toast.error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const { register, handleSubmit, setError, formState: { errors } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const {
    register: registerChange,
    handleSubmit: handleSubmitChange,
    formState: { errors: errorsChange }
  } = useForm<ChangePasswordForm>({
    resolver: zodResolver(changePasswordSchema),
  });

  const onSubmit = async (data: LoginForm) => {
    setIsLoading(true);
    try {
      const response = await api.post('/auth/login', {
        email: data.email,
        password: data.password
      });

      const { user, token } = response.data;

      if (user.mustChangePassword) {
        setPendingAuth({ user, token });
        setIsLoading(false);
        return;
      }

      login({
        ...user,
        avatar: ''
      }, token, rememberMe);

      navigate("/");
    } catch (error: any) {
      const errorMessage = error.response?.data?.error;

      if (errorMessage === 'Usuário não cadastrado' || errorMessage === 'Conta inativa. Contate o administrador.') {
        setError("email", { type: "server", message: errorMessage });
      } else if (errorMessage === 'Senha incorreta') {
        setError("password", { type: "server", message: errorMessage });
      } else if (error.response?.status === 401 || error.response?.status === 403) {
        setError("password", { type: "server", message: "Credenciais inválidas ou acesso negado" });
      } else {
        toast.error("Erro de conexão com o servidor");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const onChangePassword = async (data: ChangePasswordForm) => {
    if (!pendingAuth) return;
    setIsLoading(true);
    try {
      await api.post('/auth/change-password', {
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
      }, {
        headers: {
          Authorization: `Bearer ${pendingAuth.token}`
        }
      });
      toast.success("Senha atualizada com sucesso!");
      login({
        ...pendingAuth.user,
        mustChangePassword: false,
        avatar: ''
      }, pendingAuth.token, rememberMe);
      navigate("/");
    } catch (error: any) {
      const errorMessage = error.response?.data?.error;
      if (errorMessage) {
        toast.error(errorMessage);
      } else {
        toast.error("Erro ao alterar senha. Tente novamente mais tarde.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col justify-center items-center p-4 relative">
      <div className="absolute top-6 right-6 z-50">
        <Button
          variant="outline"
          size="icon"
          className="bg-card border-border"
          onClick={() => setTheme(theme === "light" ? "dark" : "light")}
          title={theme === "light" ? "Ativar tema escuro" : "Ativar tema claro"}
        >
          <Sun className="h-4 w-4 block dark:hidden text-muted-foreground" />
          <Moon className="h-4 w-4 hidden dark:block text-muted-foreground" />
          <span className="sr-only">Alternar tema</span>
        </Button>
      </div>

      <div className="w-full max-w-md relative z-10">
        <div className="bg-card rounded-xl overflow-hidden border border-border">
          <div className="py-6 px-8 text-center bg-primary text-primary-foreground border-b border-border">
            {brandLogo ? (
              <div className="flex justify-center">
                <img src={getFileUrl(brandLogo)} alt="Logo" className="w-56 h-24 object-contain" />
              </div>
            ) : (
              <div className="w-16 h-16 bg-white/15 rounded-xl flex items-center justify-center mx-auto">
                <Server className="w-8 h-8 text-primary-foreground" />
              </div>
            )}
          </div>

          <div className="p-6 sm:p-8">
            <div className="text-center mb-6">
              <h1 className="text-xl font-semibold tracking-tight text-foreground">{companyName}</h1>
              <p className="text-muted-foreground mt-1 text-sm">
                {requiresSetup
                  ? "Instalação e configuração inicial do sistema"
                  : pendingAuth
                  ? "Atualização obrigatória de senha"
                  : "Acesse sua conta corporativa para gerenciar a TI"}
              </p>
            </div>

            {requiresSetup ? (
              <form onSubmit={handleSubmitSetup(onSetupSubmit)} className="space-y-4" autoComplete="off">
                <div className="bg-primary/5 border border-primary/20 rounded-lg p-3.5 mb-4 text-sm">
                  <h3 className="font-semibold text-primary mb-0.5 text-sm">Bem-vindo ao SCTI</h3>
                  <p className="text-muted-foreground text-xs leading-relaxed">
                    Este é o primeiro acesso ao sistema. O usuário criado agora será o Administrador Global.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="setup-name" className="text-xs font-medium">Nome Completo <span className="text-destructive ml-0.5">*</span></Label>
                  <Input id="setup-name" placeholder="Seu nome..." className="bg-background" {...registerSetup("name")} />
                  {errorsSetup.name && <p className="text-xs text-destructive">{errorsSetup.name.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="setup-email" className="text-xs font-medium">E-mail <span className="text-destructive ml-0.5">*</span></Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input id="setup-email" type="email" placeholder="admin@empresa.com" className="pl-10 bg-background" {...registerSetup("email")} />
                  </div>
                  {errorsSetup.email && <p className="text-xs text-destructive">{errorsSetup.email.message}</p>}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="setup-new-pwd" className="text-xs font-medium">Nova Senha <span className="text-destructive ml-0.5">*</span></Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input id="setup-new-pwd" type={showNewPassword ? "text" : "password"} placeholder="Nova senha" className="pl-10 pr-10 bg-background" {...registerSetup("newPassword")} />
                      <button type="button" onClick={() => setShowNewPassword(!showNewPassword)} className="absolute right-3 top-2.5 text-muted-foreground">
                        {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {errorsSetup.newPassword && <p className="text-xs text-destructive">{errorsSetup.newPassword.message}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="setup-confirm-pwd" className="text-xs font-medium">Confirmar Senha <span className="text-destructive ml-0.5">*</span></Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input id="setup-confirm-pwd" type={showConfirmPassword ? "text" : "password"} placeholder="Repita a senha" className="pl-10 pr-10 bg-background" {...registerSetup("confirmPassword")} />
                      <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-3 top-2.5 text-muted-foreground">
                        {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {errorsSetup.confirmPassword && <p className="text-xs text-destructive">{errorsSetup.confirmPassword.message}</p>}
                  </div>
                </div>

                <Button type="submit" className="w-full mt-4" disabled={isLoading}>
                  {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {isLoading ? "Configurando..." : "Finalizar Setup"}
                </Button>
              </form>
            ) : !pendingAuth ? (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-xs font-medium">E-mail <span className="text-destructive ml-0.5">*</span></Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      autoComplete="email"
                      placeholder="nome@serrana.com.br"
                      className={`pl-10 bg-background ${errors.email ? 'border-destructive focus-visible:ring-destructive' : 'border-border'}`}
                      {...register("email")}
                    />
                  </div>
                  {errors.email && <p className="text-xs text-destructive font-medium mt-1">{errors.email.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="password" className="text-xs font-medium">Senha <span className="text-destructive ml-0.5">*</span></Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="••••••••"
                      className={`pl-10 pr-10 bg-background ${errors.password ? 'border-destructive focus-visible:ring-destructive' : 'border-border'}`}
                      {...register("password")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground transition-colors focus:outline-none"
                      title={showPassword ? "Ocultar senha" : "Ver senha"}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {errors.password && <p className="text-xs text-destructive font-medium mt-1">{errors.password.message}</p>}
                </div>

                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="remember"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-border text-primary focus:ring-primary h-4 w-4 bg-background"
                  />
                  <label htmlFor="remember" className="text-xs font-medium text-muted-foreground cursor-pointer select-none">
                    Lembrar meu acesso neste dispositivo
                  </label>
                </div>

                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {isLoading ? "Entrando..." : "Entrar no sistema"}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleSubmitChange(onChangePassword)} className="space-y-5" autoComplete="off">
                <div className="bg-primary/5 border border-primary/20 rounded-lg p-3 text-xs text-foreground leading-relaxed">
                  Como este é o seu primeiro acesso (ou sua senha foi redefinida), por segurança você precisa definir uma nova senha definitiva.
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="currentPassword" className="text-xs font-medium">Senha Atual <span className="text-destructive ml-0.5">*</span></Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="currentPassword"
                      type={showPassword ? "text" : "password"}
                      placeholder="Sua senha atual..."
                      className="pl-10 pr-10 bg-background border-border"
                      {...registerChange("currentPassword")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground transition-colors focus:outline-none"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errorsChange.currentPassword && <p className="text-xs text-destructive">{errorsChange.currentPassword.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="newPassword" className="text-xs font-medium">Nova Senha <span className="text-destructive ml-0.5">*</span></Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="newPassword"
                      type={showNewPassword ? "text" : "password"}
                      placeholder="Sua senha forte..."
                      className="pl-10 pr-10 bg-background border-border"
                      {...registerChange("newPassword")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground transition-colors focus:outline-none"
                    >
                      {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errorsChange.newPassword && <p className="text-xs text-destructive">{errorsChange.newPassword.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirmPassword" className="text-xs font-medium">Confirmar Senha <span className="text-destructive ml-0.5">*</span></Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      placeholder="Repita a nova senha..."
                      className="pl-10 pr-10 bg-background border-border"
                      {...registerChange("confirmPassword")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground transition-colors focus:outline-none"
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errorsChange.confirmPassword && <p className="text-xs text-destructive">{errorsChange.confirmPassword.message}</p>}
                </div>

                <div className="flex space-x-3 pt-2">
                  <Button type="button" variant="outline" className="w-full" onClick={() => setPendingAuth(null)}>
                    Voltar
                  </Button>
                  <Button type="submit" className="w-full" disabled={isLoading}>
                    {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Salvar
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
