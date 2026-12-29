import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

function normalizeText(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

interface SectorComboboxProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  sectors: string[];
  disabled?: boolean;
  resetKey?: unknown;
}

export function SectorCombobox({
  id,
  value,
  onChange,
  sectors,
  disabled = false,
  resetKey,
}: SectorComboboxProps) {
  const [isCustom, setIsCustom] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState(value);
  const containerRef = useRef<HTMLDivElement>(null);
  const customInputRef = useRef<HTMLInputElement>(null);

  // Sincroniza modo e texto ao abrir/trocar item editado
  useEffect(() => {
    const trimmed = value.trim();
    if (sectors.length === 0) {
      setIsCustom(true);
      setSearchTerm(value);
      return;
    }
    if (trimmed) {
      const exists = sectors.some(
        (s) => normalizeText(s) === normalizeText(trimmed)
      );
      setIsCustom(!exists);
    } else {
      setIsCustom(false);
    }
    setSearchTerm(value);
    setIsOpen(false);
  }, [resetKey, sectors.length]);

  useEffect(() => {
    if (!isOpen) {
      setSearchTerm(value);
    }
  }, [value, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setSearchTerm(value);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        setSearchTerm(value);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, value]);

  const filteredSectors = useMemo(() => {
    const q = normalizeText(searchTerm);
    if (!q) return sectors;
    return sectors.filter((s) => normalizeText(s).includes(q));
  }, [sectors, searchTerm]);

  const handleToggleMode = () => {
    const nextCustom = !isCustom;
    setIsCustom(nextCustom);
    setIsOpen(false);
    onChange('');
    setSearchTerm('');
    if (nextCustom) {
      setTimeout(() => customInputRef.current?.focus(), 0);
    }
  };

  const handleSelectSector = (sector: string) => {
    onChange(sector);
    setSearchTerm(sector);
    setIsOpen(false);
  };

  const handleCreateFromSearch = () => {
    const trimmed = searchTerm.trim();
    setIsCustom(true);
    setIsOpen(false);
    onChange(trimmed);
    setTimeout(() => customInputRef.current?.focus(), 0);
  };

  const showCustomInput = isCustom || sectors.length === 0;

  return (
    <div ref={containerRef} className="space-y-1.5 relative">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id} className="text-xs font-medium">
          Setor
        </Label>
        {sectors.length > 0 && (
          <button
            type="button"
            onClick={handleToggleMode}
            disabled={disabled}
            className="text-[11px] font-medium text-primary hover:underline cursor-pointer disabled:opacity-50"
          >
            {isCustom ? 'Selecionar Existente' : '+ Criar Novo'}
          </button>
        )}
      </div>

      {showCustomInput ? (
        <Input
          ref={customInputRef}
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Digite o nome do novo setor..."
          maxLength={80}
          disabled={disabled}
        />
      ) : (
        <div className="relative">
          <Input
            id={id}
            value={isOpen ? searchTerm : value}
            onFocus={() => {
              setSearchTerm('');
              setIsOpen(true);
            }}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              if (!isOpen) setIsOpen(true);
            }}
            onBlur={() => {
              setTimeout(() => {
                if (
                  containerRef.current &&
                  !containerRef.current.contains(document.activeElement)
                ) {
                  setIsOpen(false);
                  setSearchTerm(value);
                }
              }, 120);
            }}
            placeholder={value || 'Selecione ou busque o setor...'}
            maxLength={80}
            disabled={disabled}
            autoComplete="off"
            className="pr-8"
          />
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            onMouseDown={(e) => {
              e.preventDefault();
              if (isOpen) {
                setIsOpen(false);
                setSearchTerm(value);
              } else {
                setSearchTerm('');
                setIsOpen(true);
              }
            }}
            className="absolute right-0 top-0 h-9 w-8 flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-50"
            aria-label="Abrir lista de setores"
          >
            <ChevronDown
              className={cn('h-3.5 w-3.5 transition-transform', isOpen && 'rotate-180')}
            />
          </button>

          {isOpen && (
            <div className="absolute left-0 right-0 top-full mt-1 z-[100] rounded-lg border border-border bg-popover p-1 shadow-lg max-h-[220px] overflow-y-auto">
              {filteredSectors.length === 0 ? (
                <div className="px-2.5 py-2 text-xs text-muted-foreground flex flex-col gap-1.5">
                  <span>Nenhum setor encontrado.</span>
                  {searchTerm.trim() && (
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleCreateFromSearch();
                      }}
                      className="text-left text-primary font-medium hover:underline cursor-pointer"
                    >
                      + Criar &ldquo;{searchTerm.trim()}&rdquo;
                    </button>
                  )}
                </div>
              ) : (
                filteredSectors.map((sector) => {
                  const selected =
                    normalizeText(sector) === normalizeText(value);
                  return (
                    <button
                      key={sector}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectSector(sector);
                      }}
                      className={cn(
                        'w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs text-left transition-colors cursor-pointer',
                        selected
                          ? 'bg-primary/10 text-primary font-semibold'
                          : 'text-foreground hover:bg-muted'
                      )}
                    >
                      <span className="truncate">{sector}</span>
                      {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
