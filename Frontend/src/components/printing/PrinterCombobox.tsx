import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PrinterItem } from '@/services/printingService';
import { cn } from '@/lib/utils';

function normalizeText(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function formatPrinterLabel(printer: PrinterItem | undefined): string {
  return printer ? printer.name : '';
}

interface PrinterComboboxProps {
  id: string;
  value: string;
  onChange: (printerId: string) => void;
  printers: PrinterItem[];
  disabled?: boolean;
  resetKey?: unknown;
}

export function PrinterCombobox({
  id,
  value,
  onChange,
  printers,
  disabled = false,
  resetKey,
}: PrinterComboboxProps) {
  const [isOpen, setIsOpen] = useState(false);
  const selectedPrinter = useMemo(
    () => printers.find((p) => p.id === value),
    [printers, value]
  );
  const selectedLabel = formatPrinterLabel(selectedPrinter);
  const [searchTerm, setSearchTerm] = useState(selectedLabel);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSearchTerm(selectedLabel);
    setIsOpen(false);
  }, [resetKey, selectedLabel]);

  useEffect(() => {
    if (!isOpen) {
      setSearchTerm(selectedLabel);
    }
  }, [selectedLabel, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setSearchTerm(selectedLabel);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, selectedLabel]);

  const filteredPrinters = useMemo(() => {
    const q = normalizeText(searchTerm);
    if (!q) return printers;
    return printers.filter(
      (p) =>
        normalizeText(p.name).includes(q) ||
        normalizeText(p.serialNumber).includes(q) ||
        normalizeText(p.sector).includes(q)
    );
  }, [printers, searchTerm]);

  const handleSelectPrinter = (printer: PrinterItem) => {
    onChange(printer.id);
    setSearchTerm(formatPrinterLabel(printer));
    setIsOpen(false);
  };

  const isDisabled = disabled || printers.length === 0;

  return (
    <div ref={containerRef} className="space-y-1.5 relative">
      <Label htmlFor={id} className="text-xs font-medium">
        Impressora
      </Label>

      <div className="relative">
        <Input
          id={id}
          value={isOpen ? searchTerm : selectedLabel}
          onFocus={(e) => {
            if (isDisabled) return;
            if (!isOpen) e.currentTarget.select();
          }}
          onClick={() => {
            if (isDisabled || isOpen) return;
            setSearchTerm('');
            setIsOpen(true);
          }}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onKeyDown={(e) => {
            if (!isOpen) {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSearchTerm('');
                setIsOpen(true);
              }
              return;
            }
            if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              setIsOpen(false);
              setSearchTerm(selectedLabel);
            } else if (e.key === 'Enter') {
              e.preventDefault();
              if (filteredPrinters.length > 0) {
                handleSelectPrinter(filteredPrinters[0]);
              }
            }
          }}
          onBlur={() => {
            setTimeout(() => {
              if (
                containerRef.current &&
                !containerRef.current.contains(document.activeElement)
              ) {
                setIsOpen(false);
                setSearchTerm(selectedLabel);
              }
            }, 120);
          }}
          placeholder={
            printers.length === 0
              ? 'Nenhuma impressora ativa disponível'
              : selectedLabel || 'Selecione ou busque a impressora...'
          }
          disabled={isDisabled}
          autoComplete="off"
          className="pr-8"
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={isDisabled}
          onMouseDown={(e) => {
            e.preventDefault();
            if (isOpen) {
              setIsOpen(false);
              setSearchTerm(selectedLabel);
            } else {
              setSearchTerm('');
              setIsOpen(true);
            }
          }}
          className="absolute right-0 top-0 h-9 w-8 flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-50"
          aria-label="Abrir lista de impressoras"
        >
          <ChevronDown
            className={cn('h-3.5 w-3.5 transition-transform', isOpen && 'rotate-180')}
          />
        </button>

        {isOpen && (
          <div className="absolute left-0 right-0 top-full mt-1 z-[100] rounded-lg border border-border bg-popover p-1 shadow-lg max-h-[220px] overflow-y-auto">
            {filteredPrinters.length === 0 ? (
              <div className="px-2.5 py-2 text-xs text-muted-foreground">
                Nenhuma impressora encontrada.
              </div>
            ) : (
              filteredPrinters.map((printer) => {
                const selected = printer.id === value;
                return (
                  <button
                    key={printer.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelectPrinter(printer);
                    }}
                    className={cn(
                      'w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs text-left transition-colors cursor-pointer',
                      selected
                        ? 'bg-primary/10 text-primary font-semibold'
                        : 'text-foreground hover:bg-muted'
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <p className={cn('truncate', selected ? 'font-semibold' : 'font-medium')}>
                        {printer.name}
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        <span className="font-mono">{printer.serialNumber}</span>
                        {' • '}
                        {printer.sector}
                      </p>
                    </div>
                    {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}
