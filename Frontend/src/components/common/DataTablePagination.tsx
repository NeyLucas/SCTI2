import React, { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { 
  ChevronLeft, 
  ChevronRight, 
  ChevronsLeft, 
  ChevronsRight 
} from 'lucide-react';
import { cn } from '@/lib/utils';

export interface DataTablePaginationProps {
  currentPage: number;
  totalPages: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  pageSizeOptions?: number[];
  className?: string;
  itemLabel?: string; // ex: "registros", "itens", "senhas"
}

export function DataTablePagination({
  currentPage,
  totalPages,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50, 100],
  className,
  itemLabel = "registros",
}: DataTablePaginationProps) {
  if (totalItems === 0) return null;

  const startRecord = Math.min((currentPage - 1) * pageSize + 1, totalItems);
  const endRecord = Math.min(currentPage * pageSize, totalItems);

  // Calcula páginas visíveis para paginação inteligente
  const getVisiblePages = () => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    if (currentPage <= 3) {
      return [1, 2, 3, 4, '...', totalPages];
    }
    if (currentPage >= totalPages - 2) {
      return [1, '...', totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    }
    return [1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages];
  };

  const visiblePages = getVisiblePages();

  return (
    <div className={cn(
      "flex flex-col sm:flex-row items-center justify-between gap-3 px-3 py-3 border-t border-border bg-card/50 text-xs text-muted-foreground",
      className
    )}>
      {/* Indicador de Registros */}
      <div className="flex items-center gap-2">
        <span>
          Mostrando <strong className="text-foreground font-semibold">{startRecord}</strong> a{" "}
          <strong className="text-foreground font-semibold">{endRecord}</strong> de{" "}
          <strong className="text-foreground font-semibold">{totalItems}</strong> {itemLabel}
        </span>
      </div>

      {/* Controles de Navegação e Seletor de Página */}
      <div className="flex flex-wrap items-center gap-2 sm:gap-4">
        {onPageSizeChange && (
          <div className="flex items-center gap-1.5">
            <span className="hidden sm:inline">Exibir:</span>
            <Select
              value={String(pageSize)}
              onValueChange={(val) => onPageSizeChange(Number(val))}
            >
              <SelectTrigger className="h-7 w-[72px] text-xs bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent side="top">
                {pageSizeOptions.map((opt) => (
                  <SelectItem key={opt} value={String(opt)} className="text-xs">
                    {opt}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="hidden sm:inline">/ página</span>
          </div>
        )}

        <div className="flex items-center gap-1">
          {/* Primeira Página */}
          <Button
            variant="outline"
            size="icon"
            onClick={() => onPageChange(1)}
            disabled={currentPage <= 1}
            className="h-7 w-7 text-muted-foreground hover:text-foreground"
            title="Primeira página"
          >
            <ChevronsLeft className="w-3.5 h-3.5" />
          </Button>

          {/* Página Anterior */}
          <Button
            variant="outline"
            size="icon"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage <= 1}
            className="h-7 w-7 text-muted-foreground hover:text-foreground"
            title="Página anterior"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </Button>

          {/* Botões de Páginas Numeradas */}
          <div className="hidden sm:flex items-center gap-1">
            {visiblePages.map((page, idx) => {
              if (page === '...') {
                return (
                  <span key={`dots-${idx}`} className="px-1 text-muted-foreground">
                    ...
                  </span>
                );
              }
              const pageNum = Number(page);
              const isActive = pageNum === currentPage;
              return (
                <Button
                  key={`page-${pageNum}`}
                  variant={isActive ? "default" : "outline"}
                  size="icon"
                  onClick={() => onPageChange(pageNum)}
                  className={cn(
                    "h-7 w-7 text-xs transition-colors",
                    isActive ? "font-semibold pointer-events-none" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {pageNum}
                </Button>
              );
            })}
          </div>

          {/* Indicador simplificado em telas mobile */}
          <span className="sm:hidden px-2 font-medium text-foreground">
            {currentPage} / {totalPages}
          </span>

          {/* Próxima Página */}
          <Button
            variant="outline"
            size="icon"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage >= totalPages}
            className="h-7 w-7 text-muted-foreground hover:text-foreground"
            title="Próxima página"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </Button>

          {/* Última Página */}
          <Button
            variant="outline"
            size="icon"
            onClick={() => onPageChange(totalPages)}
            disabled={currentPage >= totalPages}
            className="h-7 w-7 text-muted-foreground hover:text-foreground"
            title="Última página"
          >
            <ChevronsRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Hook reutilizável para gerenciar a paginação de arrays de dados no cliente.
 */
export function usePagination<T>(items: T[], defaultPageSize = 10) {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);

  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  // Se o total de páginas diminuir (ex: filtro aplicado) e a página atual ficar além do limite, reseta
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(1);
    }
  }, [totalPages, currentPage]);

  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, currentPage, pageSize]);

  const handlePageSizeChange = (newSize: number) => {
    setPageSize(newSize);
    setCurrentPage(1);
  };

  return {
    currentPage,
    setCurrentPage,
    onPageChange: setCurrentPage,
    pageSize,
    setPageSize: handlePageSizeChange,
    onPageSizeChange: handlePageSizeChange,
    totalItems,
    totalPages,
    paginatedItems,
  };
}
