import React, { useRef, useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  FileText, 
  Image as ImageIcon, 
  Download, 
  Printer, 
  X, 
  ExternalLink, 
  Loader2,
  ZoomIn,
  ZoomOut,
  RotateCw
} from 'lucide-react';
import { getFileUrl, downloadFile, cn } from '@/lib/utils';

export interface FilePreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  url: string | null;
  fileName?: string;
  title?: string;
  fileType?: 'pdf' | 'image' | 'auto';
  fileSize?: string | number;
  onDownload?: () => void;
  onPrint?: () => void;
  isBlobCreated?: boolean; // if true, revokeObjectURL on close
}

export function FilePreviewModal({
  isOpen,
  onClose,
  url,
  fileName = 'documento',
  title,
  fileType = 'auto',
  fileSize,
  onDownload,
  onPrint,
  isBlobCreated = false,
}: FilePreviewModalProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);

  // Inspeciona extensão ou mime type para determinar tipo de arquivo
  const resolvedType = React.useMemo(() => {
    if (fileType !== 'auto') return fileType;
    if (!url && !fileName) return 'pdf';

    const checkStr = (fileName || url || '').toLowerCase();
    if (checkStr.endsWith('.pdf') || checkStr.includes('application/pdf')) {
      return 'pdf';
    }
    if (
      checkStr.endsWith('.png') ||
      checkStr.endsWith('.jpg') ||
      checkStr.endsWith('.jpeg') ||
      checkStr.endsWith('.webp') ||
      checkStr.endsWith('.gif') ||
      checkStr.endsWith('.svg') ||
      checkStr.startsWith('data:image/')
    ) {
      return 'image';
    }
    return 'pdf'; // fallback padrão
  }, [fileType, url, fileName]);

  const fullUrl = React.useMemo(() => {
    if (!url) return '';
    return getFileUrl(url);
  }, [url]);

  // Reseta estados visuais ao abrir novo arquivo
  useEffect(() => {
    if (isOpen) {
      setIsLoading(true);
      setZoom(1);
      setRotation(0);
    }
  }, [isOpen, url]);

  // Cleanup de Blob URL se tiver sido criada dinamicamente
  const handleClose = () => {
    if (isBlobCreated && url && url.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(url);
      } catch (err) {
        console.warn('Erro ao revogar Blob URL:', err);
      }
    }
    onClose();
  };

  const handleDownloadClick = () => {
    if (onDownload) {
      onDownload();
      return;
    }
    if (!fullUrl) return;
    downloadFile(fullUrl, fileName);
  };

  const handlePrintClick = () => {
    if (onPrint) {
      onPrint();
      return;
    }

    if (resolvedType === 'pdf') {
      try {
        if (iframeRef.current && iframeRef.current.contentWindow) {
          iframeRef.current.contentWindow.focus();
          iframeRef.current.contentWindow.print();
          return;
        }
      } catch (e) {
        console.warn('Impressão direta via iframe bloqueada por CORS/sandbox:', e);
      }

      // Fallback para impressão segura
      const printWin = window.open(fullUrl, '_blank');
      if (printWin) {
        printWin.focus();
        setTimeout(() => {
          try {
            printWin.print();
          } catch {
            // navegador pode bloquear script print direto
          }
        }, 800);
      }
    } else {
      // Impressão de Imagem
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write(`
          <!DOCTYPE html>
          <html>
            <head>
              <title>${fileName || 'Impressão de Imagem'}</title>
              <style>
                @page { margin: 10mm; }
                body {
                  margin: 0;
                  display: flex;
                  align-items: center;
                  justify-content: center;
                  min-height: 100vh;
                  background: #fff;
                }
                img {
                  max-width: 100%;
                  max-height: 95vh;
                  object-fit: contain;
                }
              </style>
            </head>
            <body>
              <img src="${fullUrl}" onload="window.print();window.close();" />
            </body>
          </html>
        `);
        printWindow.document.close();
      }
    }
  };

  if (!isOpen || !url) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent 
        hideCloseButton
        className={cn(
          "p-0 gap-0 overflow-hidden border border-border shadow-2xl flex flex-col transition-all duration-200",
          resolvedType === 'pdf' 
            ? "max-w-5xl w-[96vw] h-[92vh]" 
            : "max-w-4xl w-[95vw] max-h-[92vh]"
        )}
      >
        {/* Barra de Título e Ações */}
        <DialogHeader className="px-4 py-3 border-b border-border bg-card/95 backdrop-blur-sm flex flex-row items-center justify-between space-y-0 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 pr-4">
            <div className={cn(
              "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
              resolvedType === 'pdf' 
                ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20" 
                : "bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20"
            )}>
              {resolvedType === 'pdf' ? (
                <FileText className="w-4 h-4" />
              ) : (
                <ImageIcon className="w-4 h-4" />
              )}
            </div>

            <div className="flex flex-col min-w-0">
              <DialogTitle className="text-sm font-semibold text-foreground truncate leading-tight">
                {title || fileName}
              </DialogTitle>
              <div className="flex items-center gap-1.5 mt-0.5">
                <Badge variant="outline" className="text-[10px] font-mono px-1.5 py-0 uppercase">
                  {resolvedType === 'pdf' ? 'PDF' : fileName.split('.').pop() || 'IMAGEM'}
                </Badge>
                {fileSize && (
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {typeof fileSize === 'number' 
                      ? `${(fileSize / (1024 * 1024)).toFixed(2)} MB` 
                      : fileSize}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Botões de Ação na Toolbar */}
          <div className="flex items-center gap-1.5 shrink-0">
            {resolvedType === 'image' && (
              <div className="hidden sm:flex items-center gap-0.5 mr-2 bg-muted/60 p-0.5 rounded-lg border border-border">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground hover:text-foreground"
                  onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
                  title="Diminuir Zoom"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </Button>
                <span className="text-[11px] font-mono px-1 text-muted-foreground min-w-[42px] text-center select-none">
                  {Math.round(zoom * 100)}%
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground hover:text-foreground"
                  onClick={() => setZoom((z) => Math.min(3, z + 0.25))}
                  title="Aumentar Zoom"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground hover:text-foreground"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  title="Girar 90°"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </Button>
              </div>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePrintClick}
              className="h-8 text-xs gap-1.5"
              title="Imprimir documento"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Imprimir</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadClick}
              className="h-8 text-xs gap-1.5"
              title="Baixar arquivo para o computador"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Baixar</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={handleClose}
              className="h-8 w-8 text-muted-foreground hover:text-foreground ml-1"
              title="Fechar"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </DialogHeader>

        {/* Área de Visualização */}
        <div className="relative flex-1 w-full h-full bg-muted/40 overflow-hidden flex items-center justify-center">
          {isLoading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/60 backdrop-blur-xs z-10">
              <Loader2 className="w-7 h-7 animate-spin text-primary" />
              <span className="text-xs text-muted-foreground font-medium">Carregando visualização...</span>
            </div>
          )}

          {resolvedType === 'pdf' ? (
            <iframe
              ref={iframeRef}
              src={`${fullUrl}#toolbar=1&navpanes=0`}
              className="w-full h-full border-0 bg-white"
              title={fileName}
              onLoad={() => setIsLoading(false)}
            />
          ) : (
            <div className="w-full h-full overflow-auto p-4 flex items-center justify-center">
              <img
                src={fullUrl}
                alt={fileName}
                style={{
                  transform: `scale(${zoom}) rotate(${rotation}deg)`,
                  transition: 'transform 0.15s ease-out',
                }}
                className="max-h-[76vh] max-w-full object-contain rounded-md shadow-md select-none"
                onLoad={() => setIsLoading(false)}
                onError={() => setIsLoading(false)}
              />
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
