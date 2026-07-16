import { Search, Wrench, Download, Plus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MOCK_TOOLS } from "@/mocks/db";

export function Tools() {
  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Ferramentas Internas</h1>
          <p className="text-muted-foreground mt-2">Programas executáveis e instaladores para uso rápido.</p>
        </div>
        <Button className="shrink-0">
          <Plus className="w-4 h-4 mr-2" />
          Novo Executável
        </Button>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-card/50 p-4 rounded-3xl border border-border shadow-sm">
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary" className="px-3 py-1 text-sm cursor-pointer hover:bg-muted">Todas</Badge>
          <Badge variant="outline" className="px-3 py-1 text-sm cursor-pointer hover:bg-muted border-transparent">Utilitários</Badge>
          <Badge variant="outline" className="px-3 py-1 text-sm cursor-pointer hover:bg-muted border-transparent">Automação</Badge>
        </div>
        <div className="relative w-full md:w-64">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar ferramentas..." className="pl-9 bg-muted/50 h-9 w-full" />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {MOCK_TOOLS.map((tool) => (
          <Card key={tool.id} className="group hover:border-primary transition-colors flex flex-col">
            <CardHeader className="pb-3">
              <div className="flex justify-between items-start">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary mb-3">
                  <Wrench className="w-5 h-5" />
                </div>
                <Badge variant="outline" className="text-[10px]">{tool.category}</Badge>
              </div>
              <CardTitle className="text-lg">{tool.name}</CardTitle>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col justify-between">
              <CardDescription className="text-sm mb-4">
                {tool.description}
              </CardDescription>
              <Button className="w-full mt-auto" variant="secondary">
                <Download className="w-4 h-4 mr-2" />
                Baixar
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
