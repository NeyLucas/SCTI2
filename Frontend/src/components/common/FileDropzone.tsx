import React, { useCallback, useEffect, useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

export function getBaseFileName(fileName: string): string {
  const lastDot = fileName.lastIndexOf('.');
  return lastDot > 0 ? fileName.slice(0, lastDot) : fileName;
}

function matchesAccept(file: File, accept?: string): boolean {
  if (!accept || !accept.trim()) return true;

  const tokens = accept
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);

  if (tokens.length === 0) return true;

  const fileName = file.name.toLowerCase();
  const mimeType = (file.type || '').toLowerCase();

  return tokens.some((token) => {
    if (token.startsWith('.')) {
      return fileName.endsWith(token);
    }
    if (token.endsWith('/*')) {
      return mimeType.startsWith(token.slice(0, -1));
    }
    return mimeType === token;
  });
}

export interface FileDropzoneProps {
  onFilesSelected: (files: File[]) => void;
  multiple?: boolean;
  maxSizeMb: number;
  maxFiles?: number;
  currentFileCount?: number;
  accept?: string;
  acceptErrorMessage?: string;
  disabled?: boolean;
  pasteActive?: boolean;
  compact?: boolean;
  idleLabel?: string;
  dragLabel?: string;
  helperText?: string;
  className?: string;
}

export function FileDropzone({
  onFilesSelected,
  multiple = false,
  maxSizeMb,
  maxFiles,
  currentFileCount = 0,
  accept,
  acceptErrorMessage,
  disabled = false,
  pasteActive = false,
  compact = false,
  idleLabel,
  dragLabel = 'Solte aqui',
  helperText,
  className,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const dragCounterRef = useRef(0);
  const feedbackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [showAddedFeedback, setShowAddedFeedback] = useState(false);

  const latestPropsRef = useRef({
    onFilesSelected,
    multiple,
    maxSizeMb,
    maxFiles,
    currentFileCount,
    accept,
    acceptErrorMessage,
    disabled,
  });
  latestPropsRef.current = {
    onFilesSelected,
    multiple,
    maxSizeMb,
    maxFiles,
    currentFileCount,
    accept,
    acceptErrorMessage,
    disabled,
  };

  useEffect(() => {
    if (disabled) {
      dragCounterRef.current = 0;
      setIsDraggingOver(false);
    }
  }, [disabled]);

  useEffect(() => {
    return () => {
      if (feedbackTimeoutRef.current) {
        clearTimeout(feedbackTimeoutRef.current);
      }
    };
  }, []);

  const triggerAddedFeedback = useCallback(() => {
    if (feedbackTimeoutRef.current) {
      clearTimeout(feedbackTimeoutRef.current);
    }
    setShowAddedFeedback(true);
    feedbackTimeoutRef.current = setTimeout(() => {
      setShowAddedFeedback(false);
      feedbackTimeoutRef.current = null;
    }, 280);
  }, []);

  const processIncomingFiles = useCallback(
    (rawFiles: File[], withTactileFeedback: boolean) => {
      const {
        onFilesSelected: notifyFiles,
        multiple: allowMultiple,
        maxSizeMb: sizeLimitMb,
        maxFiles: maxCount,
        currentFileCount: existingCount,
        accept: acceptFilter,
        acceptErrorMessage: customAcceptError,
        disabled: isDisabled,
      } = latestPropsRef.current;

      if (isDisabled || rawFiles.length === 0) return;

      let candidates = rawFiles;
      if (!allowMultiple && candidates.length > 1) {
        candidates = [candidates[0]];
        toast.info('Apenas 1 arquivo é permitido. O primeiro arquivo foi selecionado.');
      }

      const validByType = candidates.filter((file) => matchesAccept(file, acceptFilter));

      if (validByType.length < candidates.length) {
        toast.error(customAcceptError || 'Formato de arquivo não permitido.');
      }

      if (validByType.length === 0) return;

      const limitBytes = sizeLimitMb * 1024 * 1024;
      const validBySize = validByType.filter((file) => file.size <= limitBytes);

      if (validBySize.length < validByType.length) {
        toast.error(
          allowMultiple
            ? `Alguns arquivos excederam o limite máximo de ${sizeLimitMb}MB e foram ignorados.`
            : `O arquivo excedeu o limite máximo de ${sizeLimitMb}MB.`
        );
      }

      if (validBySize.length === 0) return;

      let finalFiles = validBySize;
      if (allowMultiple && typeof maxCount === 'number') {
        const remaining = Math.max(0, maxCount - existingCount);
        if (remaining === 0) {
          toast.warning(`Você pode anexar no máximo ${maxCount} arquivos.`);
          return;
        }
        if (validBySize.length > remaining) {
          toast.warning(
            `Você pode anexar no máximo ${maxCount} arquivos. Apenas ${remaining} ${
              remaining === 1 ? 'arquivo foi adicionado' : 'arquivos foram adicionados'
            }.`
          );
          finalFiles = validBySize.slice(0, remaining);
        }
      }

      notifyFiles(finalFiles);

      if (withTactileFeedback) {
        triggerAddedFeedback();
      }
    },
    [triggerAddedFeedback]
  );

  useEffect(() => {
    if (!pasteActive || disabled) return;

    const handlePaste = (e: ClipboardEvent) => {
      const clipboardData = e.clipboardData;
      if (!clipboardData) return;

      const pastedFiles: File[] = [];
      if (clipboardData.files && clipboardData.files.length > 0) {
        pastedFiles.push(...Array.from(clipboardData.files));
      } else if (clipboardData.items && clipboardData.items.length > 0) {
        for (const item of Array.from(clipboardData.items)) {
          if (item.kind === 'file') {
            const file = item.getAsFile();
            if (file) pastedFiles.push(file);
          }
        }
      }

      if (pastedFiles.length === 0) {
        return;
      }

      e.preventDefault();

      const timestamp = Date.now();
      const normalizedFiles = pastedFiles.map((file, index) => {
        if (file.name && file.name.trim().length > 0) {
          return file;
        }
        const rawSubtype = file.type?.split('/')[1]?.split(';')[0]?.toLowerCase() || 'bin';
        const ext = rawSubtype === 'jpeg' ? 'jpg' : rawSubtype.replace(/[^a-z0-9]/g, '') || 'bin';
        const suffix = pastedFiles.length > 1 ? `-${index + 1}` : '';
        return new File([file], `arquivo-colado-${timestamp}${suffix}.${ext}`, {
          type: file.type,
          lastModified: file.lastModified || timestamp,
        });
      });

      processIncomingFiles(normalizedFiles, true);
    };

    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('paste', handlePaste);
    };
  }, [pasteActive, disabled, processIncomingFiles]);

  const hasDraggedFiles = (e: React.DragEvent<HTMLDivElement>) => {
    const types = e.dataTransfer?.types;
    if (!types) return false;
    return Array.from(types).includes('Files');
  };

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return;
    dragCounterRef.current += 1;
    if (hasDraggedFiles(e)) {
      setIsDraggingOver(true);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = disabled ? 'none' : 'copy';
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return;
    dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
    if (dragCounterRef.current === 0) {
      setIsDraggingOver(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = 0;
    setIsDraggingOver(false);
    if (disabled) return;

    const droppedFiles = Array.from(e.dataTransfer?.files || []);
    if (droppedFiles.length > 0) {
      processIncomingFiles(droppedFiles, true);
    }
  };

  const openFilePicker = () => {
    if (disabled) return;
    inputRef.current?.click();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openFilePicker();
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    e.target.value = '';
    if (selectedFiles.length > 0) {
      processIncomingFiles(selectedFiles, false);
    }
  };

  const resolvedIdleLabel =
    idleLabel ??
    (multiple
      ? 'Clique, arraste ou cole (Ctrl+V) arquivos'
      : 'Clique, arraste ou cole (Ctrl+V) um arquivo');

  const resolvedHelperText =
    helperText ??
    (multiple && typeof maxFiles === 'number'
      ? `Máx. ${maxFiles} arquivos • Até ${maxSizeMb}MB por arquivo`
      : `Até ${maxSizeMb}MB`);

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
      onClick={openFilePicker}
      onKeyDown={handleKeyDown}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        'relative flex flex-col items-center justify-center text-center rounded-xl border-2 border-dashed select-none transition-all duration-150 ease-out outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:border-primary',
        compact ? 'px-4 py-3.5 gap-1' : 'px-5 py-6 gap-1.5',
        disabled
          ? 'opacity-50 cursor-not-allowed border-border/50 bg-muted/20 text-muted-foreground'
          : isDraggingOver
            ? 'cursor-copy border-primary text-primary bg-primary/10 backdrop-blur-[2px] shadow-sm ring-1 ring-primary/20'
            : showAddedFeedback
              ? 'cursor-pointer border-primary/70 bg-primary/5 text-foreground'
              : 'cursor-pointer border-border/70 text-muted-foreground bg-card/85 hover:border-primary/50 hover:bg-primary/[0.04] hover:text-foreground',
        className
      )}
    >
      <input
        ref={inputRef}
        type="file"
        multiple={multiple}
        accept={accept}
        disabled={disabled}
        onChange={handleInputChange}
        className="hidden"
        tabIndex={-1}
      />

      <UploadCloud
        className={cn(
          'pointer-events-none transition-transform duration-150 ease-out',
          compact ? 'w-5 h-5' : 'w-7 h-7 mb-0.5',
          isDraggingOver ? '-translate-y-0.5 scale-105 text-primary' : 'text-muted-foreground'
        )}
      />

      <span
        className={cn(
          'pointer-events-none transition-colors duration-150',
          compact ? 'text-xs' : 'text-sm',
          isDraggingOver ? 'text-primary font-semibold tracking-wide' : 'font-medium text-foreground'
        )}
      >
        {isDraggingOver ? dragLabel : resolvedIdleLabel}
      </span>

      <span
        className={cn(
          'pointer-events-none text-[11px] transition-colors duration-150',
          isDraggingOver ? 'text-primary/80' : 'text-muted-foreground'
        )}
      >
        {resolvedHelperText}
      </span>
    </div>
  );
}
