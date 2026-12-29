import React, { useMemo, useState } from 'react';
import { Layers, Search, Tag, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

function normalizeText(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export interface CategorySidebarItem {
  id: string;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

interface CategorySidebarProps {
  title?: string;
  items: CategorySidebarItem[];
  activeId: string;
  onSelect: (id: string) => void;
  searchPlaceholder?: string;
  searchThreshold?: number;
  emptyMessage?: string;
  ariaLabel?: string;
}

export function CategorySidebar({
  title = 'Categorias',
  items,
  activeId,
  onSelect,
  searchPlaceholder = 'Filtrar categorias...',
  searchThreshold = 5,
  emptyMessage = 'Nenhuma categoria encontrada.',
  ariaLabel = 'Categorias disponíveis',
}: CategorySidebarProps) {
  const [search, setSearch] = useState('');

  const allItem = useMemo(() => items.find((item) => item.id === 'ALL'), [items]);
  const categoryItems = useMemo(
    () => items.filter((item) => item.id !== 'ALL'),
    [items]
  );

  const showSearch = categoryItems.length > searchThreshold;

  const filteredCategories = useMemo(() => {
    const q = normalizeText(search);
    if (!q) return categoryItems;
    return categoryItems.filter((item) => normalizeText(item.label).includes(q));
  }, [categoryItems, search]);

  const renderItemButton = (item: CategorySidebarItem, isAll = false) => {
    const isActive = item.id === activeId;
    const defaultIcon = isAll ? (
      <Layers className="w-3.5 h-3.5 shrink-0 opacity-85" />
    ) : (
      <Tag className="w-3.5 h-3.5 shrink-0 opacity-85" />
    );

    return (
      <button
        key={item.id}
        type="button"
        title={item.label}
        onClick={() => onSelect(item.id)}
        className={cn(
          'w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-xs transition-colors cursor-pointer text-left',
          isActive
            ? 'bg-primary text-primary-foreground font-semibold'
            : 'text-foreground hover:bg-muted font-medium'
        )}
      >
        <span className="flex items-center gap-2 min-w-0">
          {item.icon ?? defaultIcon}
          <span className="truncate">{item.label}</span>
        </span>
        {typeof item.count === 'number' && (
          <span
            className={cn(
              'tabular-nums text-[11px] shrink-0 px-1.5 py-0.5 rounded',
              isActive
                ? 'bg-primary-foreground/15 text-primary-foreground'
                : 'text-muted-foreground'
            )}
          >
            {item.count}
          </span>
        )}
      </button>
    );
  };

  return (
    <>
      {/* Mobile / Tablet: seletor compacto */}
      <div className="lg:hidden w-full">
        <Select value={activeId} onValueChange={onSelect}>
          <SelectTrigger className="w-full h-9 text-xs bg-card">
            <SelectValue placeholder={title} />
          </SelectTrigger>
          <SelectContent>
            {items.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                <span className="flex items-center gap-2">
                  <span className="truncate">{item.label}</span>
                  {typeof item.count === 'number' && (
                    <span className="text-muted-foreground tabular-nums text-[11px]">
                      ({item.count})
                    </span>
                  )}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Desktop: Master-Detail sidebar interna */}
      <aside className="hidden lg:flex lg:flex-col w-[236px] shrink-0 bg-card border border-border rounded-lg overflow-hidden sticky top-4 max-h-[calc(100vh-190px)]">
        <div className="px-3 py-2.5 border-b border-border space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-foreground">{title}</span>
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {categoryItems.length}
            </span>
          </div>

          {showSearch && (
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={searchPlaceholder}
                className="h-8 text-xs pl-8 pr-7 bg-background"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Limpar busca de categorias"
                  className="absolute right-2 top-2 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto p-1.5 space-y-0.5" aria-label={ariaLabel}>
          {!search.trim() && allItem && (
            <div className="pb-1.5 mb-1.5 border-b border-border/60">
              {renderItemButton(allItem, true)}
            </div>
          )}

          {filteredCategories.length === 0 ? (
            <div className="px-2.5 py-4 text-center text-xs text-muted-foreground">
              {emptyMessage}
            </div>
          ) : (
            filteredCategories.map((item) => renderItemButton(item, false))
          )}
        </nav>
      </aside>
    </>
  );
}
