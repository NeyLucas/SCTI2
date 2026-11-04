import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Copy,
  Check,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Clock,
  Share2,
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
import { FileKiwiShareResult } from '@/services/shareService';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  isLoading: boolean;
  result: FileKiwiShareResult | null;
  selectedCount: number;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  isOpen,
  onClose,
  isLoading,
  result,
  selectedCount,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (!result?.webfolderUrl) return;
    navigator.clipboard.writeText(result.webfolderUrl);
    setCopied(true);
    toast.success('Link copiado!');
    setTimeout(() => setCopied(false), 2500);
  };

  const handleOpen = () => {
    if (!result?.webfolderUrl) return;
    window.open(result.webfolderUrl, '_blank', 'noopener,noreferrer');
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
              Criptografando {selectedCount} {selectedCount === 1 ? 'arquivo' : 'arquivos'}...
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
