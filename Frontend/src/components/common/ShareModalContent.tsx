import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Copy,
  Check,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Clock,
  Share2,
  AlertCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { copyToClipboard } from '@/lib/clipboard';
import { FileKiwiShareResult, shareService } from '@/services/shareService';
import { cn } from '@/lib/utils';

export interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  isLoading: boolean;
  result: FileKiwiShareResult | null;
  selectedCount: number;
}

const ShareModalContent: React.FC<ShareModalProps> = ({
  isOpen,
  onClose,
  isLoading,
  result,
  selectedCount,
}) => {
  const [copied, setCopied] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<'uploading' | 'completed' | 'error'>('uploading');
  const [progress, setProgress] = useState<number>(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    if (!result) {
      setUploadStatus('uploading');
      setProgress(0);
      setUploadError(null);
      return;
    }

    setUploadStatus(result.status || 'uploading');
    setProgress(result.progress ?? 0);
    setUploadError(null);
  }, [result]);

  useEffect(() => {
    if (!isOpen || !result?.webfolderId || uploadStatus !== 'uploading') {
      return;
    }

    let isMounted = true;
    const interval = setInterval(async () => {
      try {
        const data = await shareService.getUploadProgress(result.webfolderId);
        if (!isMounted) return;
        setProgress(data.progress ?? 0);
        setUploadStatus(data.status);
        if (data.status === 'error') {
          setUploadError(data.error || 'Erro durante o upload dos arquivos.');
        }
      } catch {
        // Ignore transient polling errors
      }
    }, 600);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [isOpen, result?.webfolderId, uploadStatus]);

  const handleCopy = async () => {
    if (!result?.webfolderUrl) return;
    const ok = await copyToClipboard(result.webfolderUrl);
    if (ok) {
      setCopied(true);
      toast.success('Link copiado!');
      setTimeout(() => setCopied(false), 2500);
    } else {
      toast.error('Não foi possível copiar o link.');
    }
  };

  const handleOpen = () => {
    if (!result?.webfolderUrl) return;
    try {
      const parsed = new URL(result.webfolderUrl);
      if (parsed.protocol !== 'https:') {
        toast.error('Link de compartilhamento inválido.');
        return;
      }
      window.open(parsed.toString(), '_blank', 'noopener,noreferrer');
    } catch {
      toast.error('Link de compartilhamento inválido.');
    }
  };

  const formatBytes = (bytes: number) => {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-primary" />
            Compartilhamento
          </DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="py-8 flex flex-col items-center justify-center space-y-2 text-center">
            <Loader2 className="w-6 h-6 text-primary animate-spin" />
            <p className="text-xs font-medium text-muted-foreground">
              Gerando link para {selectedCount} {selectedCount === 1 ? 'arquivo' : 'arquivos'}...
            </p>
          </div>
        ) : result ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between px-3 py-2 bg-muted/20 rounded-lg border border-border text-xs">
              <span className="text-muted-foreground tabular-nums">
                <strong className="text-foreground">{result.fileCount}</strong>{' '}
                {result.fileCount === 1 ? 'arquivo' : 'arquivos'} • {formatBytes(result.totalSize)}
              </span>
              <Badge variant="secondary" className="gap-1 text-xs">
                <ShieldCheck className="w-3 h-3 text-emerald-500" />
                E2E
              </Badge>
            </div>

            {/* Barra de Progresso do Upload em Tempo Real */}
            <div className="p-3 rounded-lg border border-border bg-muted/15 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium flex items-center gap-1.5 text-foreground">
                  {uploadStatus === 'uploading' && (
                    <>
                      <Loader2 className="w-3.5 h-3.5 text-primary animate-spin shrink-0" />
                      Enviando arquivos...
                    </>
                  )}
                  {uploadStatus === 'completed' && (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      Upload concluído
                    </>
                  )}
                  {uploadStatus === 'error' && (
                    <>
                      <AlertCircle className="w-3.5 h-3.5 text-destructive shrink-0" />
                      Falha no envio
                    </>
                  )}
                </span>
                <span
                  className={cn(
                    'font-mono font-semibold tabular-nums',
                    uploadStatus === 'completed'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : uploadStatus === 'error'
                      ? 'text-destructive'
                      : 'text-primary'
                  )}
                >
                  {progress}%
                </span>
              </div>

              <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className={cn(
                    'h-full transition-[width] duration-300 rounded-full',
                    uploadStatus === 'completed'
                      ? 'bg-emerald-500'
                      : uploadStatus === 'error'
                      ? 'bg-destructive'
                      : 'bg-primary'
                  )}
                  style={{ width: `${Math.max(uploadStatus === 'uploading' ? 4 : 0, progress)}%` }}
                />
              </div>

              {uploadError && (
                <p className="text-[11px] text-destructive leading-snug">{uploadError}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Link</Label>
              <div className="flex items-center gap-1.5">
                <Input
                  readOnly
                  value={result.webfolderUrl}
                  className="text-xs font-mono select-all bg-muted/20 h-9"
                  onClick={(e) => e.currentTarget.select()}
                />
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  onClick={handleCopy}
                  className="shrink-0 h-9 w-9"
                  title="Copiar"
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="default"
                  onClick={handleOpen}
                  className="shrink-0 h-9 w-9"
                  title="Abrir"
                >
                  <ExternalLink className="w-4 h-4" />
                </Button>
              </div>
            </div>

            <div className="flex flex-col items-center justify-center p-4 bg-muted/20 rounded-lg border border-border">
              <div className="p-2.5 bg-white rounded-md border border-border">
                <QRCodeSVG
                  value={result.webfolderUrl}
                  size={148}
                  level="M"
                  includeMargin={false}
                />
              </div>
            </div>

            <div className="flex items-center gap-2 p-2.5 bg-amber-500/10 border border-amber-500/20 rounded-lg text-amber-700 dark:text-amber-400 text-xs tabular-nums">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>Expira em {result.retentionHours}h</span>
            </div>
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isLoading}>
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ShareModalContent;
