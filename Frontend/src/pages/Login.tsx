import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Server, Lock, Mail, Moon, Sun, Monitor, Network, Database, Shield, Wifi, Eye, EyeOff } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion, useAnimation } from "framer-motion";

import { useAuth } from "@/store/useAuth";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTheme } from "@/components/theme-provider";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { useSettings } from "@/contexts/SettingsContext";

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

const FloatingIcons = () => {
  const icons = [Monitor, Network, Database, Shield, Server, Wifi];

  const paths = useMemo(() => {
    return icons.map(() => {
      return {
        x: Array.from({ length: 5 }, () => Math.random() * (typeof window !== "undefined" ? window.innerWidth : 1000)),
        y: Array.from({ length: 5 }, () => Math.random() * (typeof window !== "undefined" ? window.innerHeight : 1000)),
        duration: Math.random() * 40 + 40
      };
    });
  }, []);

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-30 dark:opacity-10 z-0">
      {icons.map((Icon, i) => (
        <motion.div
          key={i}
          className="absolute text-primary"
          initial={{
            x: paths[i].x[0],
            y: paths[i].y[0],
          }}
          animate={{
            x: paths[i].x,
            y: paths[i].y,
            rotate: [0, 180, 360],
          }}
          transition={{
            x: {
              duration: paths[i].duration,
              repeat: Infinity,
              repeatType: "mirror",
              ease: "linear",
            },
            y: {
              duration: paths[i].duration,
              repeat: Infinity,
              repeatType: "mirror",
              ease: "linear",
            },
            rotate: {
              duration: paths[i].duration / 2,
              repeat: Infinity,
              ease: "linear"
            }
          }}
        >
          <Icon className="w-12 h-12 opacity-50" />
        </motion.div>
      ))}
    </div>
  );
};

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
    <div className="min-h-screen bg-background flex flex-col justify-center items-center p-4 relative overflow-hidden">
      {/* Animated fluid background */}
      <motion.div
        className="absolute w-[60vw] h-[60vw] blur-[120px] pointer-events-none opacity-40 dark:opacity-20"
        animate={{
          x: [0, 100, -50, 0],
          y: [0, -100, 50, 0],
          backgroundColor: ["#10b981", "#3b82f6", "#8b5cf6", "#10b981"],
          borderRadius: ["40% 60% 70% 30% / 40% 50% 60% 50%", "60% 40% 30% 70% / 60% 30% 70% 40%", "40% 60% 70% 30% / 40% 50% 60% 50%"]
        }}
        transition={{
          x: { duration: 20, repeat: Infinity, ease: "easeInOut" },
          y: { duration: 25, repeat: Infinity, ease: "easeInOut" },
          backgroundColor: { duration: 15, repeat: Infinity, ease: "linear" },
          borderRadius: { duration: 10, repeat: Infinity, ease: "linear" }
        }}
      />
      <motion.div
        className="absolute w-[70vw] h-[70vw] blur-[140px] pointer-events-none opacity-30 dark:opacity-15"
        animate={{
          x: [0, -80, 60, 0],
          y: [0, 80, -40, 0],
          backgroundColor: ["#3b82f6", "#8b5cf6", "#10b981", "#3b82f6"],
          borderRadius: ["60% 40% 30% 70% / 60% 30% 70% 40%", "40% 60% 70% 30% / 40% 50% 60% 50%", "60% 40% 30% 70% / 60% 30% 70% 40%"]
        }}
        transition={{
          x: { duration: 22, repeat: Infinity, ease: "easeInOut" },
          y: { duration: 18, repeat: Infinity, ease: "easeInOut" },
          backgroundColor: { duration: 15, repeat: Infinity, ease: "linear" },
          borderRadius: { duration: 12, repeat: Infinity, ease: "linear" }
        }}
      />
      <motion.div
        className="absolute w-[40vw] h-[40vw] blur-[100px] pointer-events-none opacity-40 dark:opacity-20"
        animate={{
          x: [0, 50, -30, 0],
          y: [0, 40, -60, 0],
          backgroundColor: ["#8b5cf6", "#10b981", "#3b82f6", "#8b5cf6"],
          borderRadius: ["30% 70% 70% 30% / 30% 30% 70% 70%", "70% 30% 30% 70% / 70% 70% 30% 30%", "30% 70% 70% 30% / 30% 30% 70% 70%"]
        }}
        transition={{
          x: { duration: 15, repeat: Infinity, ease: "easeInOut" },
          y: { duration: 20, repeat: Infinity, ease: "easeInOut" },
          backgroundColor: { duration: 15, repeat: Infinity, ease: "linear" },
          borderRadius: { duration: 8, repeat: Infinity, ease: "linear" }
        }}
      />

      <FloatingIcons />

      <div className="absolute top-6 right-6 z-50">
        <Button
          variant="outline"
          size="icon"
          className="bg-background/50 backdrop-blur-md border-border/50"
          onClick={() => setTheme(theme === "light" ? "dark" : "light")}
        >
          <Sun className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          <span className="sr-only">Alternar tema</span>
        </Button>
      </div>

      <div className="w-full max-w-md relative z-10 animate-in fade-in-50 slide-in-from-bottom-4 duration-500">
        <div className="bg-card rounded-3xl shadow-2xl overflow-hidden border border-border/80">
          <div className="pt-5 px-8 pb-5 text-center bg-primary text-primary-foreground border-b border-border/50">
            {brandLogo ? (
              <div className="flex justify-center mb-1">
                <img src={`${api.defaults.baseURL?.replace('/api', '') || 'http://localhost:3000'}${brandLogo}`} alt="Logo" className="w-64 h-32 object-contain drop-shadow-md" />
              </div>
            ) : (
              <div className="w-28 h-28 bg-primary-foreground/20 rounded-xl flex items-center justify-center mx-auto mb-2 shadow-lg shadow-primary/20">
                <Server className="w-14 h-14 text-primary-foreground" />
              </div>
            )}
          </div>

          <div className="p-8 pt-6">
            <div className="text-center mb-6">
              <h1 className="text-xl font-bold tracking-tight text-foreground">{companyName}</h1>
              <p className="text-muted-foreground mt-1 text-sm">
                {requiresSetup ? "Instalação e Setup do Sistema" : pendingAuth ? "Atualização obrigatória de senha" : "Faça login para gerenciar os recursos"}
              </p>
            </div>
            {requiresSetup ? (
              <form onSubmit={handleSubmitSetup(onSetupSubmit)} className="space-y-4" autoComplete="off">
                <div className="bg-primary/10 border border-primary/20 rounded-lg p-4 mb-4 text-sm">
                  <h3 className="font-bold text-primary mb-1">Bem-vindo ao SCTI!</h3>
                  <p className="text-muted-foreground text-xs">Este é o primeiro acesso ao sistema. O usuário criado agora será o Administrador Global. Defina sua nova senha de acesso.</p>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="setup-name">Nome Completo</Label>
                  <Input id="setup-name" placeholder="Seu nome..." className="bg-background" {...registerSetup("name")} />
                  {errorsSetup.name && <p className="text-xs text-destructive">{errorsSetup.name.message}</p>}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="setup-email">E-mail do Administrador</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input id="setup-email" type="email" placeholder="admin@empresa.com" className="pl-10 bg-background" {...registerSetup("email")} />
                  </div>
                  {errorsSetup.email && <p className="text-xs text-destructive">{errorsSetup.email.message}</p>}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="setup-new-pwd">Sua Nova Senha</Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input id="setup-new-pwd" type={showNewPassword ? "text" : "password"} placeholder="Nova senha" className="pl-10 pr-10 bg-background" {...registerSetup("newPassword")} />
                      <button type="button" onClick={() => setShowNewPassword(!showNewPassword)} className="absolute right-3 top-2.5 text-muted-foreground">
                        {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {errorsSetup.newPassword && <p className="text-xs text-destructive">{errorsSetup.newPassword.message}</p>}
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="setup-confirm-pwd">Confirmar Senha</Label>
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

                <Button type="submit" className="w-full shadow-lg mt-4" disabled={isLoading}>
                  {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {isLoading ? "Configurando..." : "Finalizar Setup"}
                </Button>
              </form>
            ) : !pendingAuth ? (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" autoComplete="off">
                <div className="space-y-2">
                  <Label htmlFor="email">E-mail corporativo</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      autoComplete="off"
                      placeholder="nome@serrana.com.br"
                      className={`pl-10 bg-background ${errors.email ? 'border-destructive focus-visible:ring-destructive' : 'border-border'}`}
                      {...register("email")}
                    />
                  </div>
                  {errors.email && <p className="text-xs text-destructive font-medium mt-1">{errors.email.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">Senha</Label>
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
                  <label htmlFor="remember" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                    Lembrar meu acesso
                  </label>
                </div>

                <Button type="submit" className="w-full shadow-lg shadow-primary/25" disabled={isLoading}>
                  {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {isLoading ? "Entrando..." : "Entrar no sistema"}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleSubmitChange(onChangePassword)} className="space-y-6" autoComplete="off">
                <div className="bg-primary/5 border border-primary/20 rounded-lg p-3 mb-2 text-sm text-primary/80">
                  Como este é o seu primeiro acesso (ou sua senha foi redefinida), por questões de segurança, você precisa definir uma nova senha definitiva.
                </div>

                <div className="space-y-2">
                  <Label htmlFor="currentPassword">Senha Atual (Provisória)</Label>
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

                <div className="space-y-2">
                  <Label htmlFor="newPassword">Nova Senha</Label>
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

                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">Confirme a Nova Senha</Label>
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
                  <Button type="submit" className="w-full shadow-lg shadow-primary/25" disabled={isLoading}>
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
