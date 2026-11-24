import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Send } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuth } from '@/store/useAuth';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getAvatarUrl, getAvatarColor } from '@/lib/utils';
import { useAllPermissions } from '@/hooks/usePermissions';

interface ScopedUser {
  id: string;
  name: string;
  role: string;
  avatar?: string | null;
  profile?: {
    id: string;
    name: string;
  } | null;
}

export function QuickMessage() {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const { checkPermission } = useAllPermissions();
  const canViewMessages = checkPermission('messages', 'view');

  const { data: allMessageUsers = [], isLoading } = useQuery<ScopedUser[]>({
    queryKey: ['scoped-users', 'messages'],
    queryFn: async () => {
      const response = await api.get('/users?scope=messages');
      return response.data.users || response.data;
    },
    enabled: canViewMessages,
  });

  const users = useMemo(
    () => allMessageUsers.filter((u) => u.id !== currentUser?.id),
    [allMessageUsers, currentUser?.id]
  );

  return (
    <Card className="flex flex-col h-[280px] xl:h-[250px] w-full border-border bg-card">
      <CardHeader className="pb-3 border-b border-border bg-card shrink-0">
        <CardTitle className="text-base font-semibold text-foreground">Recado Rápido</CardTitle>
      </CardHeader>
      <CardContent className="pt-3 space-y-1.5 overflow-y-auto flex-1">
        {isLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary" />
          </div>
        ) : (
          users.map(user => (
            <button
              key={user.id}
              onClick={() => navigate('/recados', { state: { userId: user.id, userName: user.name } })}
              className="w-full flex items-center gap-3 p-2 rounded-lg text-left transition-colors hover:bg-muted/60 border border-transparent hover:border-border group cursor-pointer"
            >
              <div className="w-8 h-8 shrink-0">
                <Avatar className="w-8 h-8">
                  <AvatarImage src={getAvatarUrl(user.avatar)} className="object-cover" />
                  <AvatarFallback className={`${getAvatarColor(user.name)} text-white text-[10px]`}>
                    {user.name.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
              </div>
              <div className="flex-1 overflow-hidden min-w-0">
                <h4 className="font-medium text-sm text-foreground truncate">{user.name}</h4>
                <p className="text-[11px] text-muted-foreground truncate">{user.profile?.name || user.role}</p>
              </div>
              <Send className="w-3.5 h-3.5 text-muted-foreground shrink-0 group-hover:text-primary transition-colors" />
            </button>
          ))
        )}
      </CardContent>
    </Card>
  );
}
