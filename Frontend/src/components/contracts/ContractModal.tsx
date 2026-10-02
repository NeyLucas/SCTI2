import { useState, useEffect } from 'react';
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
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { maskCurrency, parseCurrency } from '@/lib/masks';
import { Contract, BillingCycle, ContractStatus } from '@/services/contractService';
import {
  FileText,
  Upload,
  X,
  Calculator,
  Loader2,
  Calendar,
  Building2,
  Tag,
  Hash,
  AlertCircle
} from 'lucide-react';
import { toast } from 'sonner';

interface ContractModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (formData: FormData) => Promise<void>;
  contract?: Contract | null;
}

const CATEGORIES = [
  'Links & Telefonia',
  'Softwares & Licenças',
  'Infraestrutura & Nuvem',
  'Suporte & Manutenção',
  'Impressão & Outsourcing',
  'Segurança & CFTV',
  'Desenvolvimento & Sistemas',
  'Outros Serviços de TI',
];

export function ContractModal({ isOpen, onClose, onSave, contract }: ContractModalProps) {
  const isEditing = !!contract;

  const [title, setTitle] = useState('');
  const [provider, setProvider] = useState('');
  const [contractNumber, setContractNumber] = useState('');
  const [category, setCategory] = useState('');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('MONTHLY');
  const [amountInput, setAmountInput] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isIndeterminate, setIsIndeterminate] = useState(false);
  const [status, setStatus] = useState<ContractStatus>('ACTIVE');
  const [notes, setNotes] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [removeFile, setRemoveFile] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (contract) {
      setTitle(contract.title || '');
      setProvider(contract.provider || '');
      setContractNumber(contract.contractNumber || '');
      setCategory(contract.category || '');
      setBillingCycle(contract.billingCycle || 'MONTHLY');
      setAmountInput(contract.amount ? maskCurrency(contract.amount) : '');
      
      const sDate = contract.startDate ? contract.startDate.split('T')[0] : '';
      setStartDate(sDate);

      if (contract.endDate) {
        setEndDate(contract.endDate.split('T')[0]);
        setIsIndeterminate(false);
      } else {
        setEndDate('');
        setIsIndeterminate(true);
      }

      setStatus(contract.status || 'ACTIVE');
      setNotes(contract.notes || '');
      setSelectedFile(null);
      setRemoveFile(false);
    } else {
      setTitle('');
      setProvider('');
      setContractNumber('');
      setCategory('');
      setBillingCycle('MONTHLY');
      setAmountInput('');
      setStartDate(new Date().toISOString().split('T')[0]);
      setEndDate('');
      setIsIndeterminate(false);
      setStatus('ACTIVE');
      setNotes('');
      setSelectedFile(null);
      setRemoveFile(false);
    }
  }, [contract, isOpen]);

  // Conversões em tempo real
  const numericAmount = parseCurrency(amountInput);
  const calculatedMonthly = billingCycle === 'YEARLY'
    ? (numericAmount > 0 ? numericAmount / 12 : 0)
    : numericAmount;
  const calculatedYearly = billingCycle === 'YEARLY'
    ? numericAmount
    : (numericAmount > 0 ? numericAmount * 12 : 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      toast.error('Informe o objeto ou título do contrato.');
      return;
    }

    if (!provider.trim()) {
      toast.error('Informe a empresa fornecedora.');
      return;
    }

    if (numericAmount <= 0) {
      toast.error('Informe um valor válido para o contrato.');
      return;
    }

    if (!startDate) {
      toast.error('Informe a data de início da vigência.');
      return;
    }

    if (!isIndeterminate && !endDate) {
      toast.error('Informe a data de término ou marque como tempo indeterminado.');
      return;
    }

    if (!isIndeterminate && endDate && new Date(endDate) < new Date(startDate)) {
      toast.error('A data de término não pode ser anterior à data de início.');
      return;
    }

    try {
      setIsSubmitting(true);
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('provider', provider.trim());
      formData.append('contractNumber', contractNumber.trim());
      formData.append('category', category.trim());
      formData.append('billingCycle', billingCycle);
      formData.append('amount', String(numericAmount));
      formData.append('startDate', startDate);
      if (!isIndeterminate && endDate) {
        formData.append('endDate', endDate);
      } else {
        formData.append('endDate', '');
      }
      formData.append('status', status);
      formData.append('notes', notes.trim());

      if (selectedFile) {
        formData.append('file', selectedFile);
      }
      if (removeFile) {
        formData.append('removeFile', 'true');
      }

      await onSave(formData);
      onClose();
    } catch (err: any) {
      console.error(err);
      toast.error(err?.response?.data?.error || 'Erro ao salvar contrato.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={open => !open && !isSubmitting && onClose()}>
      <DialogContent className="max-w-2xl max-h-[92vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-3 border-b bg-muted/20">
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            <Building2 className="w-5 h-5 text-primary" />
            {isEditing ? 'Editar Contrato de TI' : 'Novo Contrato de TI'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {/* Objeto e Fornecedor */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground">
                Objeto / Título do Contrato <span className="text-destructive">*</span>
              </Label>
              <Input
                placeholder="Ex: Link Dedicado 1Gbps Matriz"
                value={title}
                onChange={e => setTitle(e.target.value)}
                disabled={isSubmitting}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground">
                Fornecedor / Razão Social <span className="text-destructive">*</span>
              </Label>
              <Input
                placeholder="Ex: Claro S.A., Microsoft, TOTVS..."
                value={provider}
                onChange={e => setProvider(e.target.value)}
                disabled={isSubmitting}
                required
              />
            </div>
          </div>

          {/* Número do Contrato e Categoria */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground">
                N° do Contrato / Proposta
              </Label>
              <div className="relative">
                <Hash className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
                <Input
                  className="pl-9"
                  placeholder="Ex: CT-2026/048"
                  value={contractNumber}
                  onChange={e => setContractNumber(e.target.value)}
                  disabled={isSubmitting}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground">
                Categoria
              </Label>
              <Select value={category} onValueChange={setCategory} disabled={isSubmitting}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione uma categoria..." />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map(cat => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Periodicidade e Valor com Banner de Conversão em Tempo Real */}
          <div className="p-3.5 bg-muted/40 rounded-xl border border-border space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-foreground">
                  Periodicidade da Cobrança <span className="text-destructive">*</span>
                </Label>
                <div className="grid grid-cols-2 gap-2 bg-background p-1 rounded-lg border">
                  <button
                    type="button"
                    onClick={() => setBillingCycle('MONTHLY')}
                    className={`py-1.5 text-xs font-bold rounded-md transition-all ${
                      billingCycle === 'MONTHLY'
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Mensal
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingCycle('YEARLY')}
                    className={`py-1.5 text-xs font-bold rounded-md transition-all ${
                      billingCycle === 'YEARLY'
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Anual
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-foreground">
                  Valor Contratado ({billingCycle === 'MONTHLY' ? 'por Mês' : 'por Ano'}) <span className="text-destructive">*</span>
                </Label>
                <Input
                  mask="currency"
                  placeholder="R$ 0,00"
                  value={amountInput}
                  onChange={e => setAmountInput(e.target.value)}
                  disabled={isSubmitting}
                  className="font-bold text-base"
                  required
                />
              </div>
            </div>

            {/* Banner Informativo de Conversão Matemática Instantânea */}
            <div className="flex items-center justify-between p-2.5 bg-background/80 rounded-lg border border-primary/20 text-xs">
              <div className="flex items-center gap-2 text-primary font-medium">
                <Calculator className="w-4 h-4 shrink-0" />
                <span>
                  {billingCycle === 'YEARLY'
                    ? 'Valor anual dividido por 12 para cálculo mensal'
                    : 'Valor mensal multiplicado por 12 para cálculo anual'}
                </span>
              </div>
              <div className="flex items-center gap-3 font-mono font-bold shrink-0">
                <div className="text-foreground">
                  <span className="text-muted-foreground font-normal text-[10px] mr-1">Mensal:</span>
                  {maskCurrency(calculatedMonthly)}
                </div>
                <div className="text-foreground">
                  <span className="text-muted-foreground font-normal text-[10px] mr-1">Anual:</span>
                  {maskCurrency(calculatedYearly)}
                </div>
              </div>
            </div>
          </div>

          {/* Vigência */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold text-foreground">
                Período de Vigência
              </Label>
              <div className="flex items-center gap-2">
                <Switch
                  id="indeterminate"
                  checked={isIndeterminate}
                  onCheckedChange={checked => {
                    setIsIndeterminate(checked);
                    if (checked) setEndDate('');
                  }}
                  disabled={isSubmitting}
                />
                <Label htmlFor="indeterminate" className="text-xs cursor-pointer text-muted-foreground">
                  Tempo indeterminado
                </Label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <span className="text-[11px] text-muted-foreground">Data de Início *</span>
                <Input
                  type="date"
                  value={startDate}
                  onChange={e => setStartDate(e.target.value)}
                  disabled={isSubmitting}
                  required
                />
              </div>

              <div className="space-y-1">
                <span className="text-[11px] text-muted-foreground">
                  Data de Término {isIndeterminate && '(Indeterminado)'}
                </span>
                <Input
                  type="date"
                  value={endDate}
                  onChange={e => setEndDate(e.target.value)}
                  disabled={isSubmitting || isIndeterminate}
                  placeholder={isIndeterminate ? 'Vigência indeterminada' : ''}
                />
              </div>
            </div>
          </div>

          {/* Status e Observações */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5 md:col-span-1">
              <Label className="text-xs font-semibold text-foreground">
                Situação Cadastral
              </Label>
              <Select
                value={status}
                onValueChange={(val: any) => setStatus(val)}
                disabled={isSubmitting}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Ativo / Vigente</SelectItem>
                  <SelectItem value="CANCELLED">Cancelado / Rescindido</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label className="text-xs font-semibold text-foreground">
                Observações / Cláusulas Chave
              </Label>
              <Textarea
                placeholder="Ex: Renovação automática a cada 12 meses; multa rescisória de 10%..."
                value={notes}
                onChange={e => setNotes(e.target.value)}
                disabled={isSubmitting}
                rows={2}
              />
            </div>
          </div>

          {/* Upload do Documento / Anexo */}
          <div className="space-y-2 pt-2 border-t">
            <Label className="text-xs font-semibold text-foreground flex items-center justify-between">
              <span>Anexo do Contrato (Documento Digitalizado)</span>
              <span className="text-[10px] text-muted-foreground">PDF, Word, Excel ou Imagem</span>
            </Label>

            {/* Se já existe arquivo no contrato e não marcou para remover */}
            {isEditing && contract?.fileName && !removeFile && !selectedFile && (
              <div className="flex items-center justify-between p-2.5 bg-muted/50 rounded-lg border border-border">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-primary shrink-0" />
                  <span className="text-xs font-medium truncate" title={contract.fileName}>
                    {contract.fileName}
                  </span>
                  {contract.fileSize && (
                    <span className="text-[10px] text-muted-foreground shrink-0">
                      ({(contract.fileSize / (1024 * 1024)).toFixed(2)} MB)
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs text-destructive hover:bg-destructive/10"
                    onClick={() => setRemoveFile(true)}
                  >
                    <X className="w-3.5 h-3.5 mr-1" />
                    Remover
                  </Button>
                </div>
              </div>
            )}

            {/* Novo arquivo selecionado */}
            {selectedFile && (
              <div className="flex items-center justify-between p-2.5 bg-primary/10 rounded-lg border border-primary/30">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-primary shrink-0" />
                  <span className="text-xs font-medium truncate text-primary">
                    {selectedFile.name}
                  </span>
                  <span className="text-[10px] text-muted-foreground shrink-0">
                    ({(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                  onClick={() => setSelectedFile(null)}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            )}

            {/* Botão de seleção */}
            {!selectedFile && (!contract?.fileName || removeFile) && (
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-border hover:border-primary/50 rounded-xl p-4 cursor-pointer transition-colors bg-muted/20 hover:bg-muted/40">
                <Upload className="w-6 h-6 text-muted-foreground mb-1" />
                <span className="text-xs font-medium text-foreground">
                  Clique para selecionar o contrato
                </span>
                <span className="text-[10px] text-muted-foreground">
                  Suporta arquivos .pdf, .docx, .xlsx, .png, .jpg
                </span>
                <input
                  type="file"
                  className="hidden"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.webp"
                  onChange={e => {
                    if (e.target.files && e.target.files[0]) {
                      setSelectedFile(e.target.files[0]);
                      setRemoveFile(false);
                    }
                  }}
                  disabled={isSubmitting}
                />
              </label>
            )}
          </div>
        </form>

        <DialogFooter className="px-6 py-3 border-t bg-muted/20 gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Gravando...
              </>
            ) : isEditing ? (
              'Salvar Alterações'
            ) : (
              'Cadastrar Contrato'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
