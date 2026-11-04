import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Copy, Check, ExternalLink, Loader2, QrCode, ShieldCheck, Clock, DownloadCloud } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
    toast.success('Link copiado para a área de transferência!');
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
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="p-2 bg-primary/10 rounded-lg text-primary">
              <DownloadCloud className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-semibold">
                Compartilhamento em Lote
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                {isLoading 
                  ? 'Processando arquivos selecionados...' 
                  : 'Link e QR Code gerados com criptografia ponta a ponta.'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {isLoading ? (
          <div className="py-10 flex flex-col items-center justify-center space-y-4 text-center">
            <div className="relative">
              <div className="w-14 h-14 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
              <div className="absolute inset-0 flex items-center justify-center">
                <Loader2 className="w-6 h-6 text-primary animate-spin" />
              </div>
            </div>
            <div className="space-y-1.5 max-w-xs">
              <p className="text-sm font-medium text-foreground">
                Preparando e enviando para o FileKiwi...
              </p>
              <p className="text-xs text-muted-foreground">
                Criptografando {selectedCount} {selectedCount === 1 ? 'arquivo' : 'arquivos'} localmente. Isso pode levar alguns segundos dependendo do tamanho.
              </p>
            </div>
          </div>
        ) : result ? (
          <div className="space-y-4 py-2">
            {/* Metadados do lote */}
            <div className="flex items-center justify-between px-3 py-2 bg-muted/40 rounded-lg border text-xs">
              <span className="text-muted-foreground">
                <strong className="text-foreground">{result.fileCount}</strong> {result.fileCount === 1 ? 'arquivo' : 'arquivos'} ({formatBytes(result.totalSize)})
              </span>
              <Badge variant="secondary" className="gap-1 text-[11px] font-normal">
                <ShieldCheck className="w-3 h-3 text-emerald-500" />
                Criptografado E2E
              </Badge>
            </div>

            {/* Input do Link + Botões */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Link de Acesso Externo:
              </label>
              <div className="flex items-center gap-2">
                <Input
                  readOnly
                  value={result.webfolderUrl}
                  className="text-xs font-mono select-all bg-muted/20"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleCopy}
                  className="shrink-0 gap-1.5"
                  title="Copiar Link"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-500" />
                      <span className="text-xs">Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span className="text-xs">Copiar</span>
                    </>
                  )}
                </Button>
                <Button
                  size="sm"
                  variant="default"
                  onClick={handleOpen}
                  className="shrink-0 gap-1.5"
                  title="Abrir no Navegador"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span className="text-xs">Abrir</span>
                </Button>
              </div>
            </div>

            {/* QR Code Container */}
            <div className="flex flex-col items-center justify-center p-4 bg-muted/30 rounded-xl border border-dashed space-y-3">
              <div className="p-3 bg-white rounded-lg shadow-sm border">
                <QRCodeSVG
                  value={result.webfolderUrl}
                  size={168}
                  level="M"
                  includeMargin={false}
                />
              </div>
              <div className="text-center space-y-0.5">
                <p className="text-xs font-medium text-foreground flex items-center justify-center gap-1.5">
                  <QrCode className="w-3.5 h-3.5 text-primary" />
                  QR Code para Celular ou Tablet
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Aponte a câmera para abrir e baixar no smartphone (Wi-Fi ou 4G).
                </p>
              </div>
            </div>

            {/* Aviso informativo de expiração */}
            <div className="flex items-start gap-2 p-2.5 bg-amber-500/10 border border-amber-500/20 rounded-lg text-amber-600 dark:text-amber-400 text-[11px]">
              <Clock className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <strong>Atenção:</strong> O link do FileKiwi é temporário (até 3 downloads por arquivo / validade de até {result.retentionHours} horas).
              </span>
            </div>
          </div>
        ) : null}

        <DialogFooter className="pt-2 border-t flex flex-row justify-end">
          <Button variant="outline" onClick={onClose} disabled={isLoading}>
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
