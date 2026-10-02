import { useNavigate } from 'react-router-dom';
import { Send } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuth } from '@/store/useAuth';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getAvatarUrl, getAvatarColor } from '@/lib/utils';

interface User {
  id: string;
  name: string;
  role: string;
  avatar?: string | null;
}

export function QuickMessage() {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();

  const { data: users = [], isLoading } = useQuery<User[]>({
    queryKey: ['users'],
    queryFn: async () => {
      const response = await api.get('/users');
      return response.data.users.filter((u: User) => u.id !== currentUser?.id);
    }
  });

  return (
    <Card className="col-span-12 xl:row-span-2 relative overflow-hidden flex flex-col h-[280px] xl:h-full w-full border-border bg-card">
      <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 blur-3xl -mr-10 -mt-10"></div>
      <CardHeader className="pb-3 relative z-10 border-b border-border bg-primary text-primary-foreground shrink-0">
        <CardTitle className="text-base">Recado Rápido</CardTitle>
        <CardDescription className="text-primary-foreground/80 text-xs">Selecione um contato.</CardDescription>
      </CardHeader>
      <CardContent className="relative z-10 pt-4 space-y-2 overflow-y-auto flex-1">
        {isLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
          </div>
        ) : (
          users.map(user => (
            <button
              key={user.id}
              onClick={() => navigate('/recados', { state: { userId: user.id, userName: user.name } })}
              className="w-full flex items-center gap-3 p-2 rounded-lg text-left transition-colors hover:bg-muted border border-transparent hover:border-primary group"
            >
              <div className="w-8 h-8 shrink-0">
                <Avatar className="w-8 h-8">
                  <AvatarImage src={getAvatarUrl(user.avatar)} className="object-cover" />
                  <AvatarFallback className={`${getAvatarColor(user.name)} text-white text-[10px]`}>{user.name.charAt(0).toUpperCase()}</AvatarFallback>
                </Avatar>
              </div>
              <div className="flex-1 overflow-hidden min-w-0">
                <h4 className="font-medium text-sm text-foreground truncate">{user.name}</h4>
                <p className="text-[10px] text-muted-foreground truncate">{user.role}</p>
              </div>
              <Send className="w-4 h-4 text-primary shrink-0 opacity-70 group-hover:opacity-100 group-hover:scale-110 transition-all" />
            </button>
          ))
        )}
      </CardContent>
    </Card>
  );
}
