import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { FileText, Sheet, Download, Loader2, Check, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useAuth } from "@/store/useAuth";

export type ReportModule = "inventory" | "mobiles" | "collectors" | "notebooks";

export interface FilterOptions {
  branchId?: string;
  status?: string;
  typeOrCategory?: string;
  search?: string;
  includeCustody?: boolean;
}

interface ExportReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  module: ReportModule;
  title: string;
  branches: Array<{ id: string; name: string }>;
  categories?: Array<{ id: string; name: string }>;
  initialFilters?: FilterOptions;
  onExport: (format: "pdf" | "excel", filters: FilterOptions) => Promise<void>;
  filteredCount?: number;
}

export function ExportReportModal({
  isOpen,
  onClose,
  module,
  title,
  branches = [],
  categories = [],
  initialFilters = {},
  onExport,
  filteredCount,
}: ExportReportModalProps) {
  const [selectedFormat, setSelectedFormat] = useState<"pdf" | "excel">("pdf");
  const [branchId, setBranchId] = useState<string>(initialFilters.branchId || "ALL");
  const [status, setStatus] = useState<string>(initialFilters.status || "ALL");
  const [typeOrCategory, setTypeOrCategory] = useState<string>(initialFilters.typeOrCategory || "ALL");
  const [search, setSearch] = useState<string>(initialFilters.search || "");
  const [includeCustody, setIncludeCustody] = useState<boolean>(initialFilters.includeCustody || false);
  const [isExporting, setIsExporting] = useState(false);

  // Sincroniza os filtros ao abrir
  React.useEffect(() => {
    if (isOpen) {
      setBranchId(initialFilters.branchId || "ALL");
      setStatus(initialFilters.status || "ALL");
      setTypeOrCategory(initialFilters.typeOrCategory || "ALL");
      setSearch(initialFilters.search || "");
      setIncludeCustody(initialFilters.includeCustody || false);
    }
  }, [isOpen, initialFilters]);

  const handleExecuteExport = async () => {
    try {
      setIsExporting(true);
      await onExport(selectedFormat, {
        branchId,
        status,
        typeOrCategory,
        search,
        includeCustody,
      });
      toast.success(
        selectedFormat === "pdf"
          ? "Relatório em PDF gerado com sucesso!"
          : "Planilha Excel gerada com sucesso!"
      );
      onClose();
    } catch (error: any) {
      console.error(error);
      toast.error(error?.message || "Ocorreu um erro ao gerar o relatório.");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !isExporting && onClose()}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle>{title}</DialogTitle>
              <DialogDescription>
                Exporte os dados com filtros e identidade corporativa formal.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Seletor de Formato (Cards) */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Formato do Documento
            </Label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setSelectedFormat("pdf")}
                className={cn(
                  "p-3 rounded-lg border text-left flex flex-col gap-1.5 transition-all relative",
                  selectedFormat === "pdf"
                    ? "border-primary bg-primary/5 ring-2 ring-primary/20 text-foreground"
                    : "border-border hover:bg-muted/50 text-muted-foreground"
                )}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <FileText className="w-4 h-4 text-rose-600" />
                    PDF Executivo
                  </div>
                  {selectedFormat === "pdf" && <Check className="w-4 h-4 text-primary" />}
                </div>
                <span className="text-[11px] leading-tight text-muted-foreground">
                  Documento formal para leitura, impressão e auditoria.
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedFormat("excel")}
                className={cn(
                  "p-3 rounded-lg border text-left flex flex-col gap-1.5 transition-all relative",
                  selectedFormat === "excel"
                    ? "border-emerald-600 bg-emerald-500/5 ring-2 ring-emerald-600/20 text-foreground"
                    : "border-border hover:bg-muted/50 text-muted-foreground"
                )}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <Sheet className="w-4 h-4 text-emerald-600" />
                    Excel (.xlsx)
                  </div>
                  {selectedFormat === "excel" && <Check className="w-4 h-4 text-emerald-600" />}
                </div>
                <span className="text-[11px] leading-tight text-muted-foreground">
                  Planilha estruturada e estilizada para análise de dados.
                </span>
              </button>
            </div>
          </div>

          {/* Filtros da Geração */}
          <div className="p-3 bg-muted/40 rounded-lg border border-border/60 space-y-3">
            <div className="flex items-center justify-between pb-1 border-b border-border/40">
              <span className="text-xs font-semibold text-foreground">Filtros da Exportação</span>
              {typeof filteredCount === "number" && (
                <span className="text-[11px] text-muted-foreground">
                  Registros na tela: <strong className="text-foreground">{filteredCount}</strong>
                </span>
              )}
            </div>

            {/* Filtro por Filial (presente em quase todos) */}
            {branches.length > 0 && (
              <div className="space-y-1">
                <Label className="text-xs">Filial</Label>
                <Select value={branchId} onValueChange={setBranchId}>
                  <SelectTrigger className="h-8 text-xs bg-background">
                    <SelectValue placeholder="Todas as Filiais" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Todas as Filiais</SelectItem>
                    {branches.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Filtro por Categoria (Inventário) ou Tipo (Celulares/Notebooks) */}
            {module === "inventory" && categories.length > 0 && (
              <div className="space-y-1">
                <Label className="text-xs">Categoria</Label>
                <Select value={typeOrCategory} onValueChange={setTypeOrCategory}>
                  <SelectTrigger className="h-8 text-xs bg-background">
                    <SelectValue placeholder="Todas as Categorias" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Todas as Categorias</SelectItem>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {module === "mobiles" && (
              <div className="space-y-1">
                <Label className="text-xs">Tipo de Aparelho</Label>
                <Select value={typeOrCategory} onValueChange={setTypeOrCategory}>
                  <SelectTrigger className="h-8 text-xs bg-background">
                    <SelectValue placeholder="Todos os Tipos" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Todos (Celulares & Tablets)</SelectItem>
                    <SelectItem value="CELULAR">Somente Celulares</SelectItem>
                    <SelectItem value="TABLET">Somente Tablets</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {module === "notebooks" && (
              <div className="space-y-1">
                <Label className="text-xs">Tipo de Equipamento</Label>
                <Select value={typeOrCategory} onValueChange={setTypeOrCategory}>
                  <SelectTrigger className="h-8 text-xs bg-background">
                    <SelectValue placeholder="Todos os Tipos" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Todos (Notebooks & PCs)</SelectItem>
                    <SelectItem value="NOTEBOOK">Somente Notebooks</SelectItem>
                    <SelectItem value="PC">Somente Computadores (PC)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Situação / Avaria */}
            {module !== "inventory" && (
              <div className="space-y-1">
                <Label className="text-xs">Situação do Item</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger className="h-8 text-xs bg-background">
                    <SelectValue placeholder="Todas as Situações" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Todos os Itens</SelectItem>
                    <SelectItem value="NORMAL">Somente Normais / Sem Avaria</SelectItem>
                    <SelectItem value="DEFECTIVE">Somente Com Avaria</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {module === "inventory" && (
              <div className="space-y-1">
                <Label className="text-xs">Situação do Estoque</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger className="h-8 text-xs bg-background">
                    <SelectValue placeholder="Todos os Itens" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Todos os Itens</SelectItem>
                    <SelectItem value="AVAILABLE">Somente com Estoque Disponível</SelectItem>
                    <SelectItem value="DEFECTIVE">Somente com Itens Avariados</SelectItem>
                    <SelectItem value="IN_USE">Somente com Itens em Uso</SelectItem>
                    <SelectItem value="EMPTY">Somente Itens Zerados</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Busca textual livre */}
            <div className="space-y-1">
              <Label className="text-xs">Buscar no Relatório (Opcional)</Label>
              <Input
                placeholder="Ex: Dell, Samsung, Cabo, João..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-8 text-xs bg-background"
              />
            </div>
          </div>

          {/* Opção Especial de Inventário: Detalhamento de Custódia */}
          {module === "inventory" && (
            <div
              className="p-3 bg-muted/50 hover:bg-muted/70 dark:bg-muted/30 border border-border rounded-lg flex items-start gap-3 transition-colors cursor-pointer"
              onClick={() => setIncludeCustody(!includeCustody)}
            >
              <Checkbox
                id="includeCustody"
                checked={includeCustody}
                onCheckedChange={(c) => setIncludeCustody(!!c)}
                className="mt-0.5 data-[state=checked]:bg-primary"
                onClick={(e) => e.stopPropagation()}
              />
              <div className="flex flex-col gap-0.5 select-none">
                <label
                  htmlFor="includeCustody"
                  className="text-xs font-semibold text-foreground cursor-pointer"
                  onClick={(e) => e.stopPropagation()}
                >
                  Incluir detalhamento de custódia nominal
                </label>
                <span className="text-[11px] text-muted-foreground leading-relaxed">
                  Exibe nominalmente com quem está cada item em uso, filial e data de entrega. No Excel, cria uma aba dedicada &quot;Custódia Detalhada&quot;.
                </span>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="pt-4 border-t mt-2 flex flex-row justify-end gap-3">
          <Button variant="outline" onClick={onClose} disabled={isExporting} className="px-4">
            Cancelar
          </Button>
          <Button
            onClick={handleExecuteExport}
            disabled={isExporting}
            className={
              selectedFormat === "excel"
                ? "bg-emerald-600 hover:bg-emerald-700 text-white px-4 shadow-sm"
                : "bg-primary hover:bg-primary/90 text-primary-foreground px-4 shadow-sm"
            }
          >
            {isExporting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Gerando Documento...
              </>
            ) : (
              <>
                <Download className="w-4 h-4 mr-2" />
                {selectedFormat === "pdf" ? "Baixar PDF" : "Baixar Excel (.xlsx)"}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
