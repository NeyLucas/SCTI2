import { Plus, Search, Megaphone, Pin } from "lucide-react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MOCK_NOTICES } from "@/mocks/db";

export function Notices() {
  const getPriorityColor = (priority: string) => {
    switch(priority) {
      case 'high': return 'bg-destructive text-destructive-foreground';
      case 'medium': return 'bg-warning text-warning-foreground';
      case 'low': return 'bg-success text-success-foreground';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Avisos</h1>
          <p className="text-muted-foreground mt-2">Comunicados gerais para a equipe de TI.</p>
        </div>
        <Button className="shrink-0">
          <Plus className="w-4 h-4 mr-2" />
          Novo Aviso
        </Button>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-card/50 p-4 rounded-3xl border border-border shadow-sm">
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary" className="px-3 py-1 text-sm cursor-pointer hover:bg-muted">Todos</Badge>
          <Badge variant="outline" className="px-3 py-1 text-sm cursor-pointer hover:bg-muted border-transparent">Ativos</Badge>
          <Badge variant="outline" className="px-3 py-1 text-sm cursor-pointer hover:bg-muted border-transparent">Expirados</Badge>
        </div>
        <div className="relative w-full md:w-64">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar avisos..." className="pl-9 bg-muted/50 h-9 w-full" />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {MOCK_NOTICES.map((notice) => (
          <Card key={notice.id} className="relative overflow-hidden group hover:shadow-md transition-all">
            <div className={`absolute top-0 left-0 w-1 h-full ${getPriorityColor(notice.priority)}`} />
            <CardHeader className="pb-3">
              <div className="flex justify-between items-start gap-2">
                <CardTitle className="text-lg leading-tight group-hover:text-primary transition-colors">{notice.title}</CardTitle>
                <Button variant="ghost" size="icon" className="h-6 w-6 -mt-1 -mr-2 text-muted-foreground hover:text-foreground">
                  <Pin className="w-3 h-3" />
                </Button>
              </div>
              <CardDescription className="text-xs flex items-center gap-1 mt-1">
                <span>{notice.author}</span>
                <span>•</span>
                <span>{format(parseISO(notice.date), "dd/MM/yyyy HH:mm", { locale: ptBR })}</span>
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-foreground/90 line-clamp-3">
                {notice.content}
              </p>
              <div className="mt-4 pt-4 border-t border-border flex justify-between items-center">
                <Badge variant={notice.active ? "success" : "secondary"} className="text-[10px] uppercase tracking-wider">
                  {notice.active ? 'Ativo' : 'Expirado'}
                </Badge>
                <Button variant="link" size="sm" className="h-auto p-0 text-xs">Ler mais</Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
