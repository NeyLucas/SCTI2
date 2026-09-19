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
    queryClient.setQueriesData({ queryKey }, (oldData: unknown) => {
      if (!Array.isArray(oldData)) return oldData;
      // Evita duplicação caso já exista no cache
      if (newItem.id && oldData.some((item) => item?.id === newItem.id)) {
        return oldData.map((item) => (item?.id === newItem.id ? { ...item, ...newItem } : item));
      }
      return [newItem, ...oldData];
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
    queryClient.setQueriesData({ queryKey }, (oldData: unknown) => {
      if (!Array.isArray(oldData)) return oldData;
      return oldData.map((item) =>
        item?.id === updatedItem.id ? { ...item, ...updatedItem } : item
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
