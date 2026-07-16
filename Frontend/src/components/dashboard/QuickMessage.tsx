import { useNavigate } from 'react-router-dom';
import { Send } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

interface User {
  id: string;
  name: string;
  role: string;
}

interface QuickMessageProps {
  users: User[];
}

export function QuickMessage({ users }: QuickMessageProps) {
  const navigate = useNavigate();

  return (
    <Card className="lg:row-span-2 relative overflow-hidden flex flex-col h-[350px] md:h-[400px] lg:h-auto lg:min-h-0">
      <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 blur-3xl -mr-10 -mt-10"></div>
      <CardHeader className="pb-3 relative z-10 border-b border-border shrink-0">
        <CardTitle className="text-base">Recado Rápido</CardTitle>
        <CardDescription className="text-xs">Selecione um contato.</CardDescription>
      </CardHeader>
      <CardContent className="relative z-10 pt-4 space-y-2 overflow-y-auto flex-1">
        {users.map(user => (
          <button
            key={user.id}
            onClick={() => navigate('/recados', { state: { userId: user.id } })}
            className="w-full flex items-center gap-3 p-2 rounded-lg text-left transition-colors hover:bg-muted border border-transparent hover:border-border"
          >
            <div className="w-8 h-8 rounded-full overflow-hidden bg-muted flex-shrink-0">
              <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${user.name}`} alt={user.name} className="w-full h-full object-cover" />
            </div>
            <div className="flex-1 overflow-hidden min-w-0">
              <h4 className="font-medium text-sm text-foreground truncate">{user.name}</h4>
              <p className="text-[10px] text-muted-foreground truncate">{user.role}</p>
            </div>
            <Send className="w-4 h-4 text-muted-foreground opacity-50 shrink-0" />
          </button>
        ))}
      </CardContent>
    </Card>
  );
}
