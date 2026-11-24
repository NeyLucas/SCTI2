"use client";

import {
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

const CELL = {
  type: "spring",
  stiffness: 520,
  damping: 34,
  mass: 0.45,
} as const;

const MOVE = {
  type: "spring",
  stiffness: 260,
  damping: 34,
  mass: 0.8,
} as const;

const EASE = [0.23, 1, 0.32, 1] as const;
const LEAVE = { duration: 0.14, ease: [0.4, 0, 1, 1] } as const;
const INSTANT = { duration: 0 } as const;

export type FilterDefinition<T> = {
  id: string;
  label: string;
  icon?: ReactNode;
  match: (item: T) => boolean;
};

export type UseFilterGridOptions<T> = {
  items: readonly T[];
  filters: readonly FilterDefinition<T>[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (id: string) => void;
};

export type UseFilterGridResult<T> = {
  active: string;
  activeLabel: string;
  select: (id: string) => void;
  visible: T[];
  counts: Record<string, number>;
  total: number;
};

export function useFilterGrid<T>({
  items,
  filters,
  value,
  defaultValue,
  onValueChange,
}: UseFilterGridOptions<T>): UseFilterGridResult<T> {
  const fallback = filters[0]?.id ?? "";
  const [internal, setInternal] = useState(() => defaultValue ?? fallback);

  const requested = value ?? internal;
  const current = filters.find((f) => f.id === requested) ?? filters[0];
  const active = current?.id ?? fallback;

  const emit = useRef(onValueChange);
  emit.current = onValueChange;

  const counts = useMemo(() => {
    const next: Record<string, number> = {};
    for (const filter of filters) {
      let n = 0;
      for (const item of items) if (filter.match(item)) n += 1;
      next[filter.id] = n;
    }
    return next;
  }, [filters, items]);

  const visible = useMemo(() => {
    const filter = filters.find((f) => f.id === active);
    if (!filter) return [...items];
    return items.filter((item) => filter.match(item));
  }, [filters, items, active]);

  const select = useCallback(
    (id: string) => {
      if (value === undefined) setInternal(id);
      if (id !== active) emit.current?.(id);
    },
    [value, active],
  );

  return {
    active,
    activeLabel: current?.label ?? "",
    select,
    visible,
    counts,
    total: items.length,
  };
}

export type FilterChipsProps<T> = {
  filters: readonly FilterDefinition<T>[];
  active: string;
  onSelect: (id: string) => void;
  counts: Record<string, number>;
  total: number;
  label: string;
  variant?: "primary" | "stone";
  animation?: "spring" | "slide";
  layoutId?: string;
  className?: string;
  actions?: ReactNode;
};

export function FilterChips<T>({
  filters,
  active,
  onSelect,
  counts,
  total,
  label,
  variant = "primary",
  animation = "spring",
  layoutId: customLayoutId,
  className,
  actions,
}: FilterChipsProps<T>) {
  const uid = useId();
  const reduced = useReducedMotion();
  const chips = useRef<(HTMLButtonElement | null)[]>([]);

  const index = Math.max(
    0,
    filters.findIndex((f) => f.id === active),
  );

  const go = useCallback(
    (i: number) => {
      const next = filters[(i + filters.length) % filters.length];
      if (!next) return;
      chips.current[(i + filters.length) % filters.length]?.focus();
      onSelect(next.id);
    },
    [filters, onSelect],
  );

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      go(i + 1);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      go(i - 1);
    } else if (e.key === "Home") {
      e.preventDefault();
      go(0);
    } else if (e.key === "End") {
      e.preventDefault();
      go(filters.length - 1);
    }
  };

  const swap = reduced ? INSTANT : CELL;

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      <div
        role="radiogroup"
        aria-label={label}
        className="flex flex-wrap items-center gap-1.5"
      >
        {filters.map((filter, i) => {
          const on = i === index;
          return (
            <button
              key={filter.id}
              ref={(node) => {
                chips.current[i] = node;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              onClick={() => onSelect(filter.id)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={cn(
                "group relative inline-grid h-7 sm:h-8 select-none place-items-center rounded-[6px] px-2.5 sm:px-3 outline-none transition-shadow",
                "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
                on ? "z-10" : "z-0"
              )}
              style={{ touchAction: "manipulation" }}
            >
              {on && animation === "slide" && (
                <motion.span
                  aria-hidden
                  layoutId={reduced ? undefined : (customLayoutId ?? `${uid}-thumb`)}
                  transition={CELL}
                  className={cn(
                    "absolute inset-0 rounded-[6px]",
                    variant === "primary"
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "bg-stone-800 dark:bg-stone-100"
                  )}
                />
              )}

              {on && animation === "spring" && (
                <motion.span
                  key="spring-active-pill"
                  aria-hidden
                  initial={reduced ? false : { opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reduced ? undefined : { opacity: 0, scale: 0.92 }}
                  transition={{ type: "spring", stiffness: 450, damping: 28 }}
                  className={cn(
                    "absolute inset-0 rounded-[6px]",
                    variant === "primary"
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "bg-stone-800 dark:bg-stone-100"
                  )}
                />
              )}

              <span
                aria-hidden
                className={cn(
                  "pointer-events-none absolute inset-0 rounded-[6px] border transition-colors",
                  on
                    ? "border-transparent"
                    : "border-border bg-card hover:bg-muted/60"
                )}
              />
              <span className="relative z-10 col-start-1 row-start-1 inline-grid">
                {/* Inactive label */}
                <motion.span
                  aria-hidden
                  initial={false}
                  animate={{ opacity: on ? 0 : 1 }}
                  transition={swap}
                  className={cn(
                    "col-start-1 row-start-1 inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium",
                    variant === "primary"
                      ? "text-muted-foreground group-hover:text-foreground"
                      : "text-stone-700 dark:text-stone-200"
                  )}
                >
                  {filter.icon}
                  {filter.label}
                  <span className="text-[10.5px] tabular-nums font-mono opacity-80">
                    {counts[filter.id] ?? 0}
                  </span>
                </motion.span>

                {/* Active label */}
                <motion.span
                  aria-hidden
                  initial={false}
                  animate={{ opacity: on ? 1 : 0 }}
                  transition={swap}
                  className={cn(
                    "col-start-1 row-start-1 inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold",
                    variant === "primary"
                      ? "text-primary-foreground"
                      : "text-stone-50 dark:text-stone-900"
                  )}
                >
                  {filter.icon}
                  {filter.label}
                  <span className="text-[10.5px] tabular-nums font-mono opacity-75">
                    {counts[filter.id] ?? 0}
                  </span>
                </motion.span>
                <span className="sr-only">
                  {filter.label}, {counts[filter.id] ?? 0} of {total}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export type FilterGridProps<T> = {
  items: readonly T[];
  filters: readonly FilterDefinition<T>[];
  getKey: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  label: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (id: string) => void;
  columns?: number;
  rowHeight?: number;
  maxRows?: number;
  gap?: number;
  emptyLabel?: string;
  className?: string;
  gridClassName?: string;
  itemClassName?: string;
  rawItem?: boolean;
  filterClassName?: string;
  variant?: "primary" | "stone";
  filterAnimation?: "spring" | "slide";
  filterActions?: ReactNode;
  renderEmpty?: () => ReactNode;
};

export function FilterGrid<T>({
  items,
  filters,
  getKey,
  renderItem,
  label,
  value,
  defaultValue,
  onValueChange,
  columns = 3,
  rowHeight = 72,
  maxRows = 4,
  gap = 8,
  emptyLabel = "Nenhum item corresponde a este filtro",
  className = "",
  gridClassName,
  itemClassName,
  rawItem = false,
  filterClassName,
  variant = "primary",
  filterAnimation = "spring",
  filterActions,
  renderEmpty,
}: FilterGridProps<T>) {
  const uid = useId();
  const gridId = `${uid}-grid`;
  const reduced = useReducedMotion();

  const { active, activeLabel, select, visible, counts, total } = useFilterGrid(
    {
      items,
      filters,
      value,
      defaultValue,
      onValueChange,
    },
  );

  const gridRef = useRef<HTMLUListElement>(null);
  const heldFocus = useRef(false);

  const isResponsiveGrid = Boolean(gridClassName);

  const cols = Math.max(1, Math.floor(columns));
  const rows = Math.min(
    Math.max(1, Math.ceil(total / cols)),
    Math.max(1, maxRows),
  );
  const box = rows * rowHeight + (rows - 1) * gap;

  const choose = useCallback(
    (id: string) => {
      const grid = gridRef.current;
      heldFocus.current =
        !!grid &&
        grid.contains(document.activeElement) &&
        grid !== document.activeElement;
      select(id);
    },
    [select],
  );

  const settle = useCallback(() => {
    if (!heldFocus.current) return;
    heldFocus.current = false;
    const grid = gridRef.current;
    if (grid && !grid.contains(document.activeElement)) grid.focus();
  }, []);

  const step = reduced ? INSTANT : { layout: MOVE, duration: 0.2, ease: EASE };
  const leave = reduced ? INSTANT : LEAVE;
  const capped = Math.ceil(total / cols) > Math.max(1, maxRows);

  return (
    <div className={cn("w-full", className)}>
      <FilterChips
        filters={filters}
        active={active}
        onSelect={choose}
        counts={counts}
        total={total}
        label={label}
        variant={variant}
        animation={filterAnimation}
        layoutId={`${uid}-thumb`}
        className={filterClassName}
        actions={filterActions}
      />

      <div className="relative mt-3">
        <ul
          id={gridId}
          ref={gridRef}
          tabIndex={-1}
          className={cn(
            "relative outline-none list-none p-0 m-0",
            isResponsiveGrid
              ? gridClassName
              : cn(
                  "overflow-y-auto overscroll-contain",
                  capped ? "[scrollbar-gutter:stable]" : ""
                )
          )}
          style={
            isResponsiveGrid
              ? undefined
              : {
                  display: "grid",
                  gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                  gridAutoRows: `${rowHeight}px`,
                  gap: `${gap}px`,
                  height: `${box}px`,
                }
          }
        >
          <AnimatePresence
            initial={false}
            mode="popLayout"
            onExitComplete={settle}
          >
            {visible.map((item) => (
              <motion.li
                key={getKey(item)}
                layout={reduced ? false : "position"}
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98, transition: leave }}
                transition={step}
                className={cn(
                  rawItem
                    ? "list-none min-w-0"
                    : "min-w-0 overflow-hidden rounded-[11px] border border-stone-200 bg-white p-2.5 shadow-[0_1px_2px_rgba(28,25,23,0.06),0_4px_10px_-8px_rgba(28,25,23,0.45)] dark:border-white/[0.16] dark:bg-[#1D1D1A] dark:shadow-[0_1px_6px_rgba(0,0,0,0.45)]",
                  itemClassName
                )}
              >
                {renderItem(item)}
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>

        <AnimatePresence initial={false}>
          {visible.length === 0 && (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: leave }}
              transition={reduced ? INSTANT : { duration: 0.2, ease: EASE }}
              className="py-12 flex flex-col items-center justify-center text-center w-full"
            >
              {renderEmpty ? (
                renderEmpty()
              ) : (
                <span className="text-xs text-muted-foreground">{emptyLabel}</span>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <p aria-live="polite" className="sr-only">
        {activeLabel}: {visible.length} of {total} shown
      </p>
    </div>
  );
}

export default FilterGrid;
