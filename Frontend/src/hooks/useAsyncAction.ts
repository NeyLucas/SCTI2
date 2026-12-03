import { useCallback, useRef, useState } from "react";

/**
 * Executa uma ação assíncrona com trava síncrona via useRef (bloqueando cliques
 * no mesmo frame <16ms) e estado reativo `isLoading` para feedback visual.
 */
export function useAsyncAction<TArgs extends unknown[], TResult = void>(
  action: (...args: TArgs) => Promise<TResult>
) {
  const lockRef = useRef(false);
  const [isLoading, setIsLoading] = useState(false);
  const actionRef = useRef(action);
  actionRef.current = action;

  const execute = useCallback(
    async (...args: TArgs): Promise<TResult | undefined> => {
      if (lockRef.current) return undefined;
      lockRef.current = true;
      setIsLoading(true);
      try {
        return await actionRef.current(...args);
      } finally {
        lockRef.current = false;
        setIsLoading(false);
      }
    },
    []
  );

  return { execute, isLoading, isLockedRef: lockRef };
}

/**
 * Gerencia travas síncronas e estados de carregamento independentes por chave
 * (ex: ações por linha em tabelas/cards como aprovar, favoritar, fixar ou excluir).
 */
export function useKeyedAsyncAction<TKey extends string | number = string>() {
  const locksRef = useRef<Set<TKey>>(new Set());
  const [loadingKeys, setLoadingKeys] = useState<Set<TKey>>(() => new Set());

  const run = useCallback(
    async <TResult = void>(
      key: TKey,
      action: () => Promise<TResult>
    ): Promise<TResult | undefined> => {
      if (locksRef.current.has(key)) return undefined;
      locksRef.current.add(key);
      setLoadingKeys((prev) => {
        const next = new Set(prev);
        next.add(key);
        return next;
      });
      try {
        return await action();
      } finally {
        locksRef.current.delete(key);
        setLoadingKeys((prev) => {
          if (!prev.has(key)) return prev;
          const next = new Set(prev);
          next.delete(key);
          return next;
        });
      }
    },
    []
  );

  const isLoading = useCallback(
    (key: TKey) => loadingKeys.has(key),
    [loadingKeys]
  );

  return { run, isLoading, isAnyLoading: loadingKeys.size > 0 };
}
