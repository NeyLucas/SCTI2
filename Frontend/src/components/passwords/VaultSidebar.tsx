import { useMemo, useState } from 'react';
import { Lock, Search, Users, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import type { PasswordVault } from '@/types';

function normalizeText(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

interface VaultSidebarProps {
  vaults: PasswordVault[];
  activeVaultId: string;
  onSelect: (vaultId: string) => void;
}

export function VaultSidebar({ vaults, activeVaultId, onSelect }: VaultSidebarProps) {
  const [vaultSearch, setVaultSearch] = useState('');
  const showSearch = vaults.length > 5;

  const filteredVaults = useMemo(() => {
    const q = normalizeText(vaultSearch);
    if (!q) return vaults;
    return vaults.filter((v) => normalizeText(v.name).includes(q));
  }, [vaults, vaultSearch]);

  const sectorVaults = useMemo(
    () => filteredVaults.filter((v) => !v.isShared),
    [filteredVaults]
  );
  const sharedVaults = useMemo(
    () => filteredVaults.filter((v) => v.isShared),
    [filteredVaults]
  );
  const showGroupHeaders = sectorVaults.length > 0 && sharedVaults.length > 0;

  const renderVaultButton = (vault: PasswordVault) => {
    const isActive = vault.id === activeVaultId;
    const count = vault._count?.passwords ?? 0;

    return (
      <button
        key={vault.id}
        type="button"
        title={vault.name}
        onClick={() => onSelect(vault.id)}
        className={cn(
          'w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-xs transition-colors cursor-pointer text-left',
          isActive
            ? 'bg-primary text-primary-foreground font-semibold'
            : 'text-foreground hover:bg-muted font-medium'
        )}
      >
        <span className="flex items-center gap-2 min-w-0">
          {vault.isShared ? (
            <Users className="w-3.5 h-3.5 shrink-0 opacity-85" />
          ) : (
            <Lock className="w-3.5 h-3.5 shrink-0 opacity-85" />
          )}
          <span className="truncate">{vault.name}</span>
        </span>
        <span
          className={cn(
            'tabular-nums text-[11px] shrink-0 px-1.5 py-0.5 rounded',
            isActive
              ? 'bg-primary-foreground/15 text-primary-foreground'
              : 'text-muted-foreground'
          )}
        >
          {count}
        </span>
      </button>
    );
  };

  return (
    <>
      {/* Mobile / Tablet: seletor compacto */}
      <div className="lg:hidden w-full">
        <Select value={activeVaultId} onValueChange={onSelect}>
          <SelectTrigger className="w-full h-9 text-xs bg-card">
            <SelectValue placeholder="Selecione o cofre" />
          </SelectTrigger>
          <SelectContent>
            {vaults.map((vault) => (
              <SelectItem key={vault.id} value={vault.id}>
                <span className="flex items-center gap-2">
                  {vault.isShared ? (
                    <Users className="w-3.5 h-3.5 shrink-0 text-muted-foreground" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 shrink-0 text-muted-foreground" />
                  )}
                  <span className="truncate">{vault.name}</span>
                  <span className="text-muted-foreground tabular-nums text-[11px]">
                    ({vault._count?.passwords ?? 0})
                  </span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Desktop: Master-Detail sidebar interna */}
      <aside className="hidden lg:flex lg:flex-col w-[248px] shrink-0 bg-card border border-border rounded-lg overflow-hidden sticky top-4 max-h-[calc(100vh-190px)]">
        <div className="px-3 py-2.5 border-b border-border space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-foreground">Cofres</span>
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {vaults.length}
            </span>
          </div>

          {showSearch && (
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
              <Input
                value={vaultSearch}
                onChange={(e) => setVaultSearch(e.target.value)}
                placeholder="Filtrar cofres..."
                className="h-8 text-xs pl-8 pr-7 bg-background"
              />
              {vaultSearch && (
                <button
                  type="button"
                  onClick={() => setVaultSearch('')}
                  aria-label="Limpar busca de cofres"
                  className="absolute right-2 top-2 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto p-1.5 space-y-3" aria-label="Cofres disponíveis">
          {filteredVaults.length === 0 ? (
            <div className="px-2.5 py-4 text-center text-xs text-muted-foreground">
              Nenhum cofre encontrado.
            </div>
          ) : (
            <>
              {sectorVaults.length > 0 && (
                <div className="space-y-0.5">
                  {showGroupHeaders && (
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground px-2.5 pt-1 pb-1">
                      Setoriais
                    </p>
                  )}
                  {sectorVaults.map(renderVaultButton)}
                </div>
              )}

              {sharedVaults.length > 0 && (
                <div className="space-y-0.5">
                  {showGroupHeaders && (
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground px-2.5 pt-1 pb-1">
                      Compartilhados
                    </p>
                  )}
                  {sharedVaults.map(renderVaultButton)}
                </div>
              )}
            </>
          )}
        </nav>
      </aside>
    </>
  );
}
