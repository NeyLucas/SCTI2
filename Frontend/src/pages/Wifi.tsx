import { Plus, Search, Eye, Copy, MoreHorizontal, Wifi as WifiIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MOCK_WIFIS } from "@/mocks/db";

export function Wifi() {
  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Redes Wi-Fi</h1>
          <p className="text-muted-foreground mt-2">Gerencie as senhas e acessos das redes sem fio.</p>
        </div>
        <Button className="shrink-0">
          <Plus className="w-4 h-4 mr-2" />
          Nova Rede
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <CardTitle>Listagem de Redes</CardTitle>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Pesquisar rede..." className="pl-9 bg-muted/50 w-full" />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>SSID (Nome da Rede)</TableHead>
                <TableHead>Filial</TableHead>
                <TableHead>Setor</TableHead>
                <TableHead>Senha</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {MOCK_WIFIS.map((wifi) => (
                <TableRow key={wifi.id}>
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      <WifiIcon className="w-4 h-4 text-muted-foreground" />
                      {wifi.ssid}
                    </div>
                  </TableCell>
                  <TableCell>{wifi.branch}</TableCell>
                  <TableCell><Badge variant="outline">{wifi.sector}</Badge></TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="font-mono bg-muted px-2 py-1 rounded text-sm">••••••••</span>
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
