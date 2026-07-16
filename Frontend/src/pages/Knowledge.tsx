import { Search, BookOpen, Clock, Plus } from "lucide-react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MOCK_ARTICLES } from "@/mocks/db";

export function Knowledge() {
  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Base de Conhecimento</h1>
          <p className="text-muted-foreground mt-2">Documentação, manuais e procedimentos padrão (SOP).</p>
        </div>
        <Button className="shrink-0">
          <Plus className="w-4 h-4 mr-2" />
          Novo Artigo
        </Button>
      </div>

      <div className="relative max-w-2xl mx-auto w-full">
        <Search className="absolute left-4 top-3.5 h-5 w-5 text-muted-foreground" />
        <Input placeholder="Pesquisar por erro, processo ou software..." className="pl-12 bg-card h-12 text-base rounded-2xl shadow-sm border-border w-full" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {MOCK_ARTICLES.map((article) => (
          <Card key={article.id} className="hover:shadow-md transition-shadow cursor-pointer group">
            <CardHeader className="pb-3">
              <CardDescription className="text-xs font-semibold text-primary uppercase tracking-wider mb-1">
                {article.category}
              </CardDescription>
              <CardTitle className="text-lg group-hover:text-primary transition-colors flex items-start gap-2">
                <BookOpen className="w-5 h-5 shrink-0 mt-0.5 text-muted-foreground group-hover:text-primary" />
                {article.title}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-4 text-xs text-muted-foreground mb-4">
                <span>Por {article.author}</span>
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {format(parseISO(article.date), "dd MMM, yyyy", { locale: ptBR })}
                </span>
              </div>
              <div className="flex gap-2 flex-wrap mt-auto">
                {article.tags.map(tag => (
                  <Badge key={tag} variant="secondary" className="text-[10px] font-medium bg-muted text-muted-foreground hover:bg-muted/80">{tag}</Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
