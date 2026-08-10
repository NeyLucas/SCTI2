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
import { ChangePasswordModal } from "@/components/auth/ChangePasswordModal";

const loginSchema = z.object({
  email: z.string().email("E-mail inválido"),
  password: z.string().min(6, "A senha deve ter no mínimo 6 caracteres"),
});

type LoginForm = z.infer<typeof loginSchema>;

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
  const navigate = useNavigate();
  const { login } = useAuth();
  const { theme, setTheme } = useTheme();
  
  const [pendingAuth, setPendingAuth] = useState<PendingAuth>(null);
  const [rememberMe, setRememberMe] = useState(true);
  
  const { register, handleSubmit, formState: { errors } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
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
      if (error.response?.status === 401) {
        toast.error("Credenciais inválidas");
      } else {
        toast.error("Erro de conexão com o servidor");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordChanged = () => {
    if (pendingAuth) {
      login({
        ...pendingAuth.user,
        mustChangePassword: false,
        avatar: ''
      }, pendingAuth.token, rememberMe);
      navigate("/");
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col justify-center items-center p-4 relative overflow-hidden">
      {pendingAuth && (
        <ChangePasswordModal 
          token={pendingAuth.token} 
          onSuccess={handlePasswordChanged} 
          onCancel={() => setPendingAuth(null)} 
        />
      )}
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
        <div className="bg-white dark:bg-card rounded-3xl shadow-2xl overflow-hidden border border-border/80">
          <div className="p-8 text-center border-b border-border/50">
            <div className="w-16 h-16 bg-primary/20 rounded-xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-primary/20">
              <Server className="w-8 h-8 text-primary" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">SCTI - <span className="text-primary">Serrana</span></h1>
            <p className="text-muted-foreground mt-2 text-sm">Faça login para gerenciar os recursos</p>
          </div>
          
          <div className="p-8">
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
                    className="pl-10 bg-white dark:bg-slate-900 border-border"
                    {...register("email")}
                  />
                </div>
                {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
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
                    className="pl-10 pr-10 bg-white dark:bg-slate-900 border-border"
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
                {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
              </div>

              <div className="flex items-center space-x-2">
                <input 
                  type="checkbox" 
                  id="remember" 
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-border text-primary focus:ring-primary h-4 w-4 bg-white dark:bg-slate-900" 
                />
                <label htmlFor="remember" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                  Lembrar meu acesso
                </label>
              </div>
              
              <Button type="submit" className="w-full shadow-lg shadow-primary/25" disabled={isLoading}>
                {isLoading ? "Entrando..." : "Entrar no sistema"}
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
