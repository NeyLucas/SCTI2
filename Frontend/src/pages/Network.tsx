import { Plus, Search, Folder, Globe, MoreHorizontal } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MOCK_NETWORK_RESOURCES } from "@/mocks/db";

export function Network() {
  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Recursos de Rede</h1>
          <p className="text-muted-foreground mt-2">Mapeamento de pastas compartilhadas, FTP e acessos de rede.</p>
        </div>
        <Button className="shrink-0">
          <Plus className="w-4 h-4 mr-2" />
          Novo Recurso
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <CardTitle>Listagem de Recursos</CardTitle>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Buscar recurso..." className="pl-9 bg-muted/50 w-full" />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Caminho / URL</TableHead>
                <TableHead>Protocolo</TableHead>
                <TableHead>Permissão</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {MOCK_NETWORK_RESOURCES.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      {item.protocol === 'SMB' ? <Folder className="w-4 h-4 text-primary" /> : <Globe className="w-4 h-4 text-warning" />}
                      <div>
                        {item.name}
                        <div className="text-[10px] text-muted-foreground font-normal">{item.description}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground bg-muted/30 p-1 rounded inline-block mt-3">{item.path}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-[10px]">{item.protocol}</Badge>
                  </TableCell>
                  <TableCell className="text-sm">{item.permission}</TableCell>
                  <TableCell className="text-right">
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
