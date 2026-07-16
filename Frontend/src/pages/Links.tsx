import { Search, ExternalLink, Star, Plus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MOCK_LINKS } from "@/mocks/db";

export function Links() {
  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Links Úteis</h1>
          <p className="text-muted-foreground mt-2">Acesso rápido aos painéis e ferramentas web.</p>
        </div>
        <Button className="shrink-0">
          <Plus className="w-4 h-4 mr-2" />
          Novo Link
        </Button>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-card/50 p-4 rounded-3xl border border-border shadow-sm">
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary" className="px-3 py-1 text-sm cursor-pointer hover:bg-muted">Todos</Badge>
          <Badge variant="outline" className="px-3 py-1 text-sm cursor-pointer hover:bg-muted border-transparent">Monitoramento</Badge>
          <Badge variant="outline" className="px-3 py-1 text-sm cursor-pointer hover:bg-muted border-transparent">Infraestrutura</Badge>
        </div>
        <div className="relative w-full md:w-64">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar links..." className="pl-9 bg-muted/50 h-9 w-full" />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {MOCK_LINKS.map((link) => (
          <Card key={link.id} className="group hover:shadow-md transition-all cursor-pointer relative overflow-hidden" onClick={() => window.open('about:blank', '_blank')}>
            <CardHeader className="pb-3">
              <div className="flex justify-between items-start gap-2">
                <CardTitle className="text-base group-hover:text-primary transition-colors flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                    <ExternalLink className="w-4 h-4" />
                  </div>
                  {link.title}
                </CardTitle>
                <Star className={`w-4 h-4 transition-colors ${link.isFavorite ? 'fill-warning text-warning' : 'text-muted-foreground group-hover:text-warning'}`} />
              </div>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-xs font-mono text-muted-foreground line-clamp-1 truncate bg-muted/50 p-1.5 rounded">
                {link.url}
              </CardDescription>
              <div className="mt-4">
                <Badge variant="outline" className="text-[10px] bg-background">{link.category}</Badge>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
