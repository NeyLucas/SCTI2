import React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  confirmText?: string;
  loadingText?: string;
  cancelText?: string;
  variant?: "destructive" | "default";
  onConfirm: () => void | Promise<void>;
  isLoading?: boolean;
  children?: React.ReactNode;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title = "Confirmar exclusão",
  description = "Esta ação não poderá ser desfeita.",
  confirmText = "Excluir",
  loadingText,
  cancelText = "Cancelar",
  variant = "destructive",
  onConfirm,
  isLoading = false,
  children,
}: ConfirmDialogProps) {
  const [internalLoading, setInternalLoading] = React.useState(false);
  const lockRef = React.useRef(false);
  const effectiveLoading = Boolean(isLoading || internalLoading);

  const handleOpenChange = (nextOpen: boolean) => {
    if (effectiveLoading && !nextOpen) return;
    onOpenChange(nextOpen);
  };

  const handleConfirm = async () => {
    if (lockRef.current || effectiveLoading) return;
    lockRef.current = true;
    setInternalLoading(true);
    try {
      await onConfirm();
      onOpenChange(false);
    } catch {
      // Erros são tratados pelo caller/mutation via toast; mantém o diálogo aberto.
    } finally {
      lockRef.current = false;
      setInternalLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="sm:max-w-[400px]"
        onEscapeKeyDown={(e) => {
          if (effectiveLoading) e.preventDefault();
        }}
        onPointerDownOutside={(e) => {
          if (effectiveLoading) e.preventDefault();
        }}
      >
        <DialogHeader className="border-b-0 pb-0">
          <div className="flex items-start gap-3">
            {variant === "destructive" && (
              <div className="w-9 h-9 rounded-lg bg-destructive/10 text-destructive flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <DialogTitle className="text-left text-base font-semibold">{title}</DialogTitle>
              {description && (
                <DialogDescription className="text-left mt-1 text-xs text-muted-foreground">
                  {description}
                </DialogDescription>
              )}
            </div>
          </div>
        </DialogHeader>

        {children && (
          <div className="py-1">
            {children}
          </div>
        )}

        <DialogFooter className="mt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleOpenChange(false)}
            disabled={effectiveLoading}
          >
            {cancelText}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={variant === "destructive" ? "destructive" : "default"}
            onClick={handleConfirm}
            loading={effectiveLoading}
            loadingText={loadingText}
          >
            {confirmText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
