import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Share2,
  Copy,
  Check,
  Loader2,
  ExternalLink,
  FileText,
  HardDrive,
  AlertCircle,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { toast } from 'sonner';
import { shareService } from '@/services/shareService';

export interface ShareableItem {
  id: string;
  name: string;
  fileSize?: string | number | null;
}

interface ShareModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type: 'tools' | 'files';
  items: ShareableItem[];
  onSuccess?: () => void;
}

function parseBytesFromText(sizeVal?: string | number | null): number {
  if (!sizeVal) return 0;
  if (typeof sizeVal === 'number') return sizeVal;
  const normalized = sizeVal.trim().toUpperCase();
  const match = normalized.match(/^([\d.,]+)\s*(B|KB|MB|GB|TB)?$/);
  if (!match) return 0;
  const val = parseFloat(match[1].replace(',', '.'));
  if (isNaN(val)) return 0;
  const unit = match[2] || 'B';
  const multipliers: Record<string, number> = {
    B: 1,
    KB: 1024,
    MB: 1024 * 1024,
    GB: 1024 * 1024 * 1024,
    TB: 1024 * 1024 * 1024 * 1024,
  };
  return val * (multipliers[unit] || 1);
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return 'Tamanho calculado no envio';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  open,
  onOpenChange,
  type,
  items,
  onSuccess,
}) => {
  const [title, setTitle] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [retentionHours, setRetentionHours] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) {
      setTitle('');
      setIsGenerating(false);
      setShareUrl(null);
      setRetentionHours(null);
      setErrorMessage(null);
      setCopied(false);
    }
  }, [open]);

  const estimatedTotalBytes = items.reduce(
    (acc, item) => acc + parseBytesFromText(item.fileSize),
    0
  );

  const handleGenerateLink = async () => {
    if (items.length === 0) return;
    setIsGenerating(true);
    setErrorMessage(null);

    try {
      const itemType = type === 'tools' ? 'TOOL' : 'FILE';
      const response = await shareService.shareViaFileKiwi(
        items.map((i) => ({ id: i.id, type: itemType })),
        title.trim() || undefined
      );

      setShareUrl(response.webfolderUrl);
      setRetentionHours(response.retentionHours || null);
      toast.success('Link de compartilhamento gerado com sucesso!');
    } catch (error: any) {
      const msg =
        error?.response?.data?.error ||
        error?.response?.data?.message ||
        'Não foi possível gerar o link no FileKiwi.';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success('Link copiado para a área de transferência!');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error('Erro ao copiar o link.');
    }
  };

  const handleClose = () => {
    if (shareUrl && onSuccess) {
      onSuccess();
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader className="border-b pb-3">
          <DialogTitle className="flex items-center gap-2">
            <Share2 className="w-5 h-5 text-primary" />
            Compartilhar via FileKiwi
          </DialogTitle>
          <DialogDescription>
            Gere um link externo temporário para compartilhar os arquivos selecionados.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          {!shareUrl && (
            <div className="space-y-2">
              <Label htmlFor="share-title">Título do Pacote (Opcional)</Label>
              <Input
                id="share-title"
                placeholder="Ex: Instaladores Padrão TI"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={isGenerating}
              />
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold text-muted-foreground">
                Arquivos Selecionados ({items.length})
              </Label>
              <Badge variant="outline" className="text-[11px] font-normal gap-1">
                <HardDrive className="w-3 h-3 text-muted-foreground" />
                {formatBytes(estimatedTotalBytes)}
              </Badge>
            </div>

            <div className="max-h-48 overflow-y-auto space-y-1.5 rounded-md border bg-muted/20 p-2">
              {items.map((item) => {
                const itemSize =
                  typeof item.fileSize === 'number'
                    ? formatBytes(item.fileSize)
                    : item.fileSize || 'Local';
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 bg-card border rounded-md px-3 py-2 text-sm"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-primary shrink-0" />
                      <span className="font-medium truncate text-foreground">
                        {item.name}
                      </span>
                    </div>
                    <Badge variant="secondary" className="text-[10px] shrink-0 font-mono">
                      {itemSize}
                    </Badge>
                  </div>
                );
              })}
            </div>
          </div>

          {errorMessage && (
            <div className="flex items-start gap-2.5 p-3 rounded-md bg-destructive/10 border border-destructive/20 text-destructive text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {isGenerating && (
            <div className="flex flex-col items-center justify-center py-5 px-4 rounded-md bg-muted/30 border border-dashed text-center space-y-2">
              <Loader2 className="w-6 h-6 text-primary animate-spin" />
              <div className="space-y-0.5">
                <p className="text-sm font-medium text-foreground">
                  Enviando arquivos para o FileKiwi...
                </p>
                <p className="text-xs text-muted-foreground">
                  Aguarde enquanto a pasta compartilhada é criada.
                </p>
              </div>
            </div>
          )}

          {shareUrl && !isGenerating && (
            <div className="space-y-2.5 p-3.5 rounded-md bg-primary/5 border border-primary/20 animate-in fade-in duration-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-primary text-xs font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  Link pronto para compartilhamento
                </div>
                {retentionHours && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Clock className="w-3 h-3" />
                    Expira em {retentionHours}h
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Input
                  readOnly
                  value={shareUrl}
                  className="font-mono text-xs bg-background h-9"
                  onClick={(e) => e.currentTarget.select()}
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={handleCopy}
                  className="shrink-0 gap-1.5 h-9"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copiar
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="shrink-0 h-9 w-9"
                  asChild
                  title="Abrir no navegador"
                >
                  <a href={shareUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </Button>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="pt-4 border-t mt-2 flex flex-row justify-end gap-3">
          <Button type="button" variant="outline" onClick={handleClose} disabled={isGenerating}>
            {shareUrl ? 'Concluir' : 'Cancelar'}
          </Button>
          {!shareUrl && (
            <Button
              type="button"
              onClick={handleGenerateLink}
              disabled={isGenerating || items.length === 0}
              className="gap-2"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Gerando Link...
                </>
              ) : (
                <>
                  <Share2 className="w-4 h-4" />
                  Gerar Link FileKiwi
                </>
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
