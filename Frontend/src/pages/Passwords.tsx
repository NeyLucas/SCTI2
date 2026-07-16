import { Plus, Search, Eye, Copy, MoreHorizontal, Lock as LockIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MOCK_PASSWORDS } from "@/mocks/db";

export function Passwords() {
  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Senhas e Credenciais</h1>
          <p className="text-muted-foreground mt-2">Cofre de senhas seguro da equipe de TI.</p>
        </div>
        <Button className="shrink-0">
          <Plus className="w-4 h-4 mr-2" />
          Nova Credencial
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <CardTitle>Listagem de Senhas</CardTitle>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Buscar por título ou url..." className="pl-9 bg-muted/50 w-full" />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Título</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead>Usuário</TableHead>
                <TableHead>Senha</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {MOCK_PASSWORDS.map((pwd) => (
                <TableRow key={pwd.id}>
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      <LockIcon className="w-4 h-4 text-muted-foreground" />
                      <div>
                        {pwd.title}
                        <div className="text-[10px] text-muted-foreground font-normal">{pwd.url}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell><Badge variant="outline">{pwd.category}</Badge></TableCell>
                  <TableCell className="text-muted-foreground">{pwd.username}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="font-mono bg-muted px-2 py-1 rounded text-sm">••••••••••••</span>
                      <Button variant="ghost" size="icon" className="h-6 w-6" title="Copiar senha">
                        <Copy className="w-3 h-3 text-muted-foreground" />
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon">
                      <Eye className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon">
                      <MoreHorizontal className="w-4 h-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
