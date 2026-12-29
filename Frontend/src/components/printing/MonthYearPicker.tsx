import { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatReferenceMonthLong } from '@/services/printingService';

const MONTHS = [
  { num: '01', label: 'Jan' },
  { num: '02', label: 'Fev' },
  { num: '03', label: 'Mar' },
  { num: '04', label: 'Abr' },
  { num: '05', label: 'Mai' },
  { num: '06', label: 'Jun' },
  { num: '07', label: 'Jul' },
  { num: '08', label: 'Ago' },
  { num: '09', label: 'Set' },
  { num: '10', label: 'Out' },
  { num: '11', label: 'Nov' },
  { num: '12', label: 'Dez' },
];

interface MonthYearPickerProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  savedMonths?: string[];
  disabled?: boolean;
  className?: string;
}

export function MonthYearPicker({
  id,
  value,
  onChange,
  savedMonths = [],
  disabled = false,
  className,
}: MonthYearPickerProps) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = String(now.getMonth() + 1).padStart(2, '0');
  const currentValue = `${currentYear}-${currentMonth}`;

  const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevYear = prevDate.getFullYear();
  const prevMonth = String(prevDate.getMonth() + 1).padStart(2, '0');
  const prevValue = `${prevYear}-${prevMonth}`;

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState<number>(() => {
    const parsedYear = Number(value?.split('-')[0]);
    return Number.isInteger(parsedYear) && parsedYear >= 2000 && parsedYear <= 2100
      ? parsedYear
      : currentYear;
  });

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const parsedYear = Number(value?.split('-')[0]);
    if (Number.isInteger(parsedYear) && parsedYear >= 2000 && parsedYear <= 2100) {
      setViewYear(parsedYear);
    }
  }, [open, value]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const savedSet = new Set(savedMonths);

  const handleSelectMonth = (monthNum: string) => {
    onChange(`${viewYear}-${monthNum}`);
    setOpen(false);
  };

  const handleSelectCurrent = () => {
    setViewYear(currentYear);
    onChange(currentValue);
    setOpen(false);
  };

  const handleSelectPrevious = () => {
    setViewYear(prevYear);
    onChange(prevValue);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 text-xs text-foreground shadow-xs transition-colors',
          'hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary',
          'disabled:cursor-not-allowed disabled:opacity-50'
        )}
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        <span className="flex items-center gap-2 min-w-0">
          <Calendar className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <span className={cn('truncate', !value && 'text-muted-foreground')}>
            {value ? formatReferenceMonthLong(value) : 'Selecionar mês'}
          </span>
        </span>
        <ChevronDown
          className={cn(
            'h-3.5 w-3.5 text-muted-foreground shrink-0 transition-transform',
            open && 'rotate-180'
          )}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Selecionar mês e ano"
          className="absolute left-0 top-full mt-1.5 z-50 w-[264px] rounded-lg border border-border bg-popover p-3 shadow-md"
        >
          <div className="flex items-center justify-between mb-2.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setViewYear((y) => y - 1)}
              aria-label="Ano anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm font-semibold tabular-nums text-foreground">
              {viewYear}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setViewYear((y) => y + 1)}
              aria-label="Próximo ano"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {MONTHS.map((m) => {
              const key = `${viewYear}-${m.num}`;
              const isSelected = value === key;
              const isSaved = savedSet.has(key);

              return (
                <button
                  key={key}
                  type="button"
                  title={isSaved ? 'Mês já lançado' : undefined}
                  onClick={() => handleSelectMonth(m.num)}
                  className={cn(
                    'relative h-8 rounded-md text-xs font-medium transition-colors flex items-center justify-center',
                    isSelected
                      ? 'bg-primary text-primary-foreground font-semibold'
                      : 'text-foreground hover:bg-muted'
                  )}
                >
                  {m.label}
                  {isSaved && (
                    <span
                      className={cn(
                        'absolute top-1 right-1 h-1.5 w-1.5 rounded-full',
                        isSelected ? 'bg-primary-foreground' : 'bg-emerald-500'
                      )}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-center gap-2 border-t border-border mt-2.5 pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-2.5 text-[11px] text-primary"
              onClick={handleSelectPrevious}
            >
              Mês passado
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-2.5 text-[11px] text-primary"
              onClick={handleSelectCurrent}
            >
              Mês atual
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
