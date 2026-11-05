import { useState, useEffect, useRef } from "react";
import { Package, Search, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

interface InventoryItem {
  id: string;
  name: string;
  qtyAvailable: number;
  category: { id: string; name: string };
}

interface InventorySearchInputProps {
  onSelect: (item: InventoryItem) => void;
  placeholder?: string;
  className?: string;
}

export function InventorySearchInput({ onSelect, placeholder = "Buscar item pelo nome...", className }: InventorySearchInputProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedTerm, setDebouncedTerm] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedTerm(searchTerm), 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [wrapperRef]);

  const { data: results = [], isFetching } = useQuery<InventoryItem[]>({
    queryKey: ['inventorySearch', debouncedTerm],
    queryFn: async () => {
      if (!debouncedTerm) return [];
      const res = await api.get('/inventory/items');
      const allItems: InventoryItem[] = res.data;
      
      const term = debouncedTerm.toLowerCase();
      return allItems.filter(item => 
        item.name.toLowerCase().includes(term) || 
        item.category?.name.toLowerCase().includes(term)
      ).slice(0, 10);
    },
    enabled: debouncedTerm.length > 0,
    staleTime: 60000,
  });

  const handleSelect = (item: InventoryItem) => {
    setIsOpen(false);
    setSearchTerm("");
    onSelect(item);
  };

  return (
    <div ref={wrapperRef} className={cn("relative w-full", className)}>
      <div className="relative">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input 
          type="text" 
          placeholder={placeholder}
          className="w-full pl-9 pr-10"
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => {
            if (searchTerm.length > 0) setIsOpen(true);
          }}
        />
        {isFetching && (
          <Loader2 className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-muted-foreground" />
        )}
      </div>

      {isOpen && debouncedTerm.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1.5 bg-background border border-border rounded-md shadow-2xl z-[100] overflow-hidden">
          {isFetching && results.length === 0 ? (
            <div className="p-4 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
              Buscando itens...
            </div>
          ) : results.length === 0 ? (
            <div className="p-4 text-center text-sm text-muted-foreground">
              Nenhum item encontrado.
            </div>
          ) : (
            <div className="overflow-y-auto max-h-[260px] p-1 flex flex-col gap-1">
              {results.map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleSelect(item)}
                  className="w-full text-left p-2 hover:bg-muted rounded-md transition-colors flex items-center gap-3 group"
                >
                  <div className="shrink-0 bg-primary/10 text-primary p-2 rounded-md">
                    <Package className="w-4 h-4" />
                  </div>
                  <div className="flex flex-col overflow-hidden w-full">
                    <span className="text-sm font-medium text-foreground truncate">
                      {item.name}
                    </span>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold truncate">
                        {item.category?.name}
                      </span>
                      <span className="text-muted-foreground text-[10px]">•</span>
                      <span className="text-[10px] text-muted-foreground">
                        Estoque atual: {item.qtyAvailable}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
