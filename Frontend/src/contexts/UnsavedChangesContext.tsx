import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

interface UnsavedChangesContextValue {
  isDirty: boolean;
  setDirty: (dirty: boolean, message?: string) => void;
  requestNavigation: (onProceed: () => void) => void;
}

const DEFAULT_MESSAGE =
  'As alterações feitas neste lançamento ainda não foram salvas e serão perdidas. Deseja sair da página?';

const UnsavedChangesContext = createContext<UnsavedChangesContextValue>({
  isDirty: false,
  setDirty: () => {},
  requestNavigation: (onProceed) => onProceed(),
});

export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
  const [isDirty, setIsDirtyState] = useState(false);
  const [message, setMessage] = useState(DEFAULT_MESSAGE);
  const [dialogOpen, setDialogOpen] = useState(false);
  const pendingActionRef = useRef<(() => void) | null>(null);
  const isDirtyRef = useRef(false);

  const setDirty = useCallback((dirty: boolean, customMessage?: string) => {
    isDirtyRef.current = dirty;
    setIsDirtyState(dirty);
    setMessage(customMessage || DEFAULT_MESSAGE);
  }, []);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = message;
      return message;
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty, message]);

  const requestNavigation = useCallback((onProceed: () => void) => {
    if (!isDirtyRef.current) {
      onProceed();
      return;
    }
    pendingActionRef.current = onProceed;
    setDialogOpen(true);
  }, []);

  const handleConfirmLeave = useCallback(() => {
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    isDirtyRef.current = false;
    setIsDirtyState(false);
    setDialogOpen(false);
    action?.();
  }, []);

  const handleCancelLeave = useCallback((open: boolean) => {
    if (!open) {
      pendingActionRef.current = null;
      setDialogOpen(false);
    }
  }, []);

  return (
    <UnsavedChangesContext.Provider value={{ isDirty, setDirty, requestNavigation }}>
      {children}
      <ConfirmDialog
        open={dialogOpen}
        onOpenChange={handleCancelLeave}
        title="Alterações não salvas"
        description={message}
        confirmText="Sair sem salvar"
        cancelText="Continuar na página"
        variant="destructive"
        onConfirm={handleConfirmLeave}
      />
    </UnsavedChangesContext.Provider>
  );
}

export function useUnsavedChanges() {
  return useContext(UnsavedChangesContext);
}
