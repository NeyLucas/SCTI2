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
import { FileText, Sheet, Download, Loader2, Check, Eye } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export type ReportModule = "inventory" | "allocations" | "terms" | "mobiles" | "collectors" | "notebooks";

export interface FilterOptions {
  branchId?: string;
  status?: string;
  typeOrCategory?: string;
  search?: string;
  includeCustody?: boolean;
  signatureStatus?: string;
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
  const [signatureStatus, setSignatureStatus] = useState<string>(initialFilters.signatureStatus || "ALL");
  const [search, setSearch] = useState<string>(initialFilters.search || "");
  const [includeCustody, setIncludeCustody] = useState<boolean>(initialFilters.includeCustody || false);
  const [isExporting, setIsExporting] = useState(false);

  React.useEffect(() => {
    if (isOpen) {
      setBranchId(initialFilters.branchId || "ALL");
      setStatus(initialFilters.status || "ALL");
      setTypeOrCategory(initialFilters.typeOrCategory || "ALL");
      setSignatureStatus(initialFilters.signatureStatus || "ALL");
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
        signatureStatus,
        search,
        includeCustody,
      });
      if (selectedFormat === "excel") {
        toast.success("Planilha Excel gerada com sucesso!");
      }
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
              <DialogDescription className="sr-only">
                {title}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label className="text-xs font-medium text-muted-foreground">
              Formato do documento
            </Label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setSelectedFormat("pdf")}
                className={cn(
                  "p-3 rounded-lg border text-left flex items-center justify-between transition-colors relative cursor-pointer",
                  selectedFormat === "pdf"
                    ? "border-primary bg-primary/5 text-foreground font-semibold"
                    : "border-border hover:bg-muted/50 text-muted-foreground font-medium"
                )}
              >
                <div className="flex items-center gap-2 text-sm">
                  <FileText className="w-4 h-4 text-rose-600" />
                  PDF
                </div>
                {selectedFormat === "pdf" && <Check className="w-4 h-4 text-primary" />}
              </button>

              <button
                type="button"
                onClick={() => setSelectedFormat("excel")}
                className={cn(
                  "p-3 rounded-lg border text-left flex items-center justify-between transition-colors relative cursor-pointer",
                  selectedFormat === "excel"
                    ? "border-emerald-600 bg-emerald-500/5 text-foreground font-semibold"
                    : "border-border hover:bg-muted/50 text-muted-foreground font-medium"
                )}
              >
                <div className="flex items-center gap-2 text-sm">
                  <Sheet className="w-4 h-4 text-emerald-600" />
                  Excel (.xlsx)
                </div>
                {selectedFormat === "excel" && <Check className="w-4 h-4 text-emerald-600" />}
              </button>
            </div>
          </div>

          <div className="p-3 bg-muted/40 rounded-lg border border-border space-y-3">
            <div className="flex items-center justify-between pb-1.5 border-b border-border">
              <span className="text-xs font-semibold text-foreground">Filtros da Exportação</span>
              {typeof filteredCount === "number" && (
                <span className="text-xs text-muted-foreground tabular-nums">
                  Registros na tela: <strong className="text-foreground">{filteredCount}</strong>
                </span>
              )}
            </div>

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

            {(module === "inventory" || module === "allocations" || module === "terms") && categories.length > 0 && (
              <div className="space-y-1">
                <Label className="text-xs">Categoria</Label>
                <Select value={typeOrCategory} onValueChange={setTypeOrCategory}>
                  <SelectTrigger className="h-8 text-xs bg-background">
                    <SelectValue placeholder="Todas as Categorias" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Todas as Categorias</SelectItem>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={module === "terms" ? c.name : c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {module === "allocations" && (
              <div className="space-y-1">
                <Label className="text-xs">Situação da Alocação</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger className="h-8 text-xs bg-background">
                    <SelectValue placeholder="Todas as Situações" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Todas as Alocações</SelectItem>
                    <SelectItem value="IN_USE">Somente Em Uso / Em Aberto</SelectItem>
                    <SelectItem value="RETURNED">Somente Devolvidos</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {module === "terms" && (
              <>
                <div className="space-y-1">
                  <Label className="text-xs">Situação do Termo</Label>
                  <Select value={status} onValueChange={setStatus}>
                    <SelectTrigger className="h-8 text-xs bg-background">
                      <SelectValue placeholder="Todos os Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">Todos os Status</SelectItem>
                      <SelectItem value="ACTIVE">Somente Ativos (Em Posse)</SelectItem>
                      <SelectItem value="RETURNED">Somente Devolvidos</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Status da Assinatura</Label>
                  <Select value={signatureStatus} onValueChange={setSignatureStatus}>
                    <SelectTrigger className="h-8 text-xs bg-background">
                      <SelectValue placeholder="Todas as Assinaturas" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">Todas</SelectItem>
                      <SelectItem value="SIGNED">Assinado / Anexado</SelectItem>
                      <SelectItem value="PENDING">Pendente de Assinatura</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </>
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

            <div className="space-y-1">
              <Label className="text-xs">Buscar no Relatório</Label>
              <Input
                placeholder="Ex: Dell, Samsung, Cabo, João..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-8 text-xs bg-background"
              />
            </div>
          </div>

          {module === "inventory" && (
            <div
              className="px-3 py-2.5 bg-muted/40 hover:bg-muted/60 border border-border rounded-lg flex items-center gap-2.5 transition-colors cursor-pointer"
              onClick={() => setIncludeCustody(!includeCustody)}
            >
              <Checkbox
                id="includeCustody"
                checked={includeCustody}
                onCheckedChange={(c) => setIncludeCustody(!!c)}
                className="data-[state=checked]:bg-primary"
                onClick={(e) => e.stopPropagation()}
              />
              <label
                htmlFor="includeCustody"
                className="text-xs font-medium text-foreground cursor-pointer select-none"
                onClick={(e) => e.stopPropagation()}
              >
                Incluir detalhamento de custódia nominal (itens em uso)
              </label>
            </div>
          )}
        </div>

        <DialogFooter className="pt-4 border-t border-border mt-2 flex flex-row justify-end gap-3">
          <Button variant="outline" onClick={onClose} disabled={isExporting} className="px-4">
            Cancelar
          </Button>
          <Button
            onClick={handleExecuteExport}
            disabled={isExporting}
            className={
              selectedFormat === "excel"
                ? "bg-emerald-600 hover:bg-emerald-700 text-white px-4"
                : "bg-primary hover:bg-primary/90 text-primary-foreground px-4"
            }
          >
            {isExporting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                {selectedFormat === "pdf" ? "Gerando Visualização..." : "Gerando Planilha..."}
              </>
            ) : (
              <>
                {selectedFormat === "pdf" ? (
                  <>
                    <Eye className="w-4 h-4 mr-2" />
                    Visualizar PDF
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4 mr-2" />
                    Baixar Excel (.xlsx)
                  </>
                )}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
