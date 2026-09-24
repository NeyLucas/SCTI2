import { QueryClient } from '@tanstack/react-query';

/**
 * Utilitários de Gerenciamento Atômico de Cache (TanStack Query)
 * 
 * Permitem atualizar, inserir ou remover itens no cache em memória instantaneamente,
 * preservando todas as entidades que não foram alteradas e sincronizando em segundo plano.
 */
export const atomicCache = {
  /**
   * Insere atomicamente um novo item em todas as queries que correspondam à chave base.
   */
  addItem: <T extends { id?: string | number }>(
    queryClient: QueryClient,
    queryKey: unknown[],
    newItem: T
  ) => {
    // Normalização defensiva: desaninha se vier como { user: ... }, { item: ... }, { tool: ... }, etc.
    const normalizedItem: any = (newItem as any)?.user || (newItem as any)?.item || (newItem as any)?.tool || (newItem as any)?.file || (newItem as any)?.link || (newItem as any)?.data || newItem;

    if (!normalizedItem || typeof normalizedItem !== 'object' || !normalizedItem.id) {
      queryClient.invalidateQueries({ queryKey, refetchType: 'active' });
      return;
    }

    queryClient.setQueriesData({ queryKey }, (oldData: unknown) => {
      if (!Array.isArray(oldData)) return oldData;
      // Evita duplicação caso já exista no cache
      if (normalizedItem.id && oldData.some((item) => item?.id === normalizedItem.id)) {
        return oldData.map((item) => (item?.id === normalizedItem.id ? { ...item, ...normalizedItem } : item));
      }
      return [normalizedItem, ...oldData];
    });
    // Invalida em segundo plano para manter integridade com o backend
    queryClient.invalidateQueries({ queryKey, refetchType: 'active' });
  },

  /**
   * Atualiza atomicamente apenas a entidade modificada dentro do cache, mantendo as outras inalteradas.
   */
  updateItem: <T extends { id?: string | number }>(
    queryClient: QueryClient,
    queryKey: unknown[],
    updatedItem: T
  ) => {
    const normalizedItem: any = (updatedItem as any)?.user || (updatedItem as any)?.item || (updatedItem as any)?.tool || (updatedItem as any)?.file || (updatedItem as any)?.link || (updatedItem as any)?.data || updatedItem;

    if (!normalizedItem || typeof normalizedItem !== 'object' || !normalizedItem.id) {
      queryClient.invalidateQueries({ queryKey, refetchType: 'active' });
      return;
    }

    queryClient.setQueriesData({ queryKey }, (oldData: unknown) => {
      if (!Array.isArray(oldData)) return oldData;
      return oldData.map((item) =>
        item?.id === normalizedItem.id ? { ...item, ...normalizedItem } : item
      );
    });
    queryClient.invalidateQueries({ queryKey, refetchType: 'active' });
  },

  /**
   * Remove atomicamente um item do cache em memória.
   */
  removeItem: (
    queryClient: QueryClient,
    queryKey: unknown[],
    deletedId: string | number
  ) => {
    queryClient.setQueriesData({ queryKey }, (oldData: unknown) => {
      if (!Array.isArray(oldData)) return oldData;
      return oldData.filter((item) => item?.id !== deletedId);
    });
    queryClient.invalidateQueries({ queryKey, refetchType: 'active' });
  },

  /**
   * Atualiza parcialmente campos de um item específico (ex: alternar favorito, status, etc.)
   */
  patchItem: <T extends Record<string, any> = Record<string, any>>(
    queryClient: QueryClient,
    queryKey: unknown[],
    id: string | number,
    patch: Partial<T> | Record<string, any>
  ) => {
    queryClient.setQueriesData({ queryKey }, (oldData: unknown) => {
      if (!Array.isArray(oldData)) return oldData;
      return oldData.map((item) =>
        item?.id === id ? { ...item, ...patch } : item
      );
    });
    queryClient.invalidateQueries({ queryKey, refetchType: 'active' });
  }
};
