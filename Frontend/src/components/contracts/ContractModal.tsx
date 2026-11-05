import { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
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
import {
  Contract,
  BillingCycle,
  ContractStatus,
  ContractCategory,
  contractService,
} from '@/services/contractService';
import {
  FileText,
  Upload,
  X,
  Calculator,
  Loader2,
  Building2,
  Hash,
} from 'lucide-react';
import { toast } from 'sonner';

interface ContractModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (formData: FormData) => Promise<void>;
  contract?: Contract | null;
}

export function ContractModal({ isOpen, onClose, onSave, contract }: ContractModalProps) {
  const isEditing = !!contract;
  const queryClient = useQueryClient();

  const { data: categories = [] } = useQuery<ContractCategory[]>({
    queryKey: ['contract-categories'],
    queryFn: contractService.getCategories,
  });

  const [title, setTitle] = useState('');
  const [provider, setProvider] = useState('');
  const [contractNumber, setContractNumber] = useState('');
  const [category, setCategory] = useState('');
  const [isCustomCategory, setIsCustomCategory] = useState(false);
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
    if (!isOpen) return;

    if (contract) {
      setTitle(contract.title || '');
      setProvider(contract.provider || '');
      setContractNumber(contract.contractNumber || '');
      const cat = contract.category || '';
      setCategory(cat);
      if (cat && categories.length > 0) {
        const exists = categories.some(c => c.name.toLowerCase() === cat.toLowerCase());
        setIsCustomCategory(!exists);
      } else if (categories.length === 0) {
        setIsCustomCategory(true);
      } else {
        setIsCustomCategory(false);
      }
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
      setIsCustomCategory(categories.length === 0);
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
  }, [contract, isOpen, categories.length]);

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

      const trimmedCategory = category.trim();
      if (trimmedCategory) {
        const exists = categories.some(c => c.name.toLowerCase() === trimmedCategory.toLowerCase());
        if (!exists) {
          try {
            await contractService.createCategory(trimmedCategory);
            queryClient.invalidateQueries({ queryKey: ['contract-categories'] });
          } catch (catErr: any) {
            console.warn('Erro ao criar categoria:', catErr);
          }
        }
      }

      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('provider', provider.trim());
      formData.append('contractNumber', contractNumber.trim());
      formData.append('category', trimmedCategory);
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
        <DialogHeader className="px-6 pt-5 pb-3.5 border-b border-border bg-card">
          <DialogTitle className="text-lg font-semibold flex items-center gap-2">
            <Building2 className="w-5 h-5 text-primary" />
            {isEditing ? 'Editar Contrato de TI' : 'Novo Contrato de TI'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-foreground">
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
              <Label className="text-xs font-medium text-foreground">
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-foreground">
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
              <div className="flex items-center justify-between">
                <Label className="text-xs font-medium text-foreground">
                  Categoria
                </Label>
                {categories.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsCustomCategory(!isCustomCategory);
                      if (!isCustomCategory) {
                        setCategory('');
                      }
                    }}
                    className="text-[11px] font-medium text-primary hover:underline cursor-pointer"
                    disabled={isSubmitting}
                  >
                    {isCustomCategory ? 'Selecionar Existente' : '+ Criar Nova'}
                  </button>
                )}
              </div>

              {isCustomCategory || categories.length === 0 ? (
                <Input
                  placeholder="Digite o nome da nova categoria..."
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                  disabled={isSubmitting}
                />
              ) : (
                <Select value={category} onValueChange={setCategory} disabled={isSubmitting}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione uma categoria..." />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map(cat => (
                      <SelectItem key={cat.id} value={cat.name}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>

          <div className="p-3.5 bg-muted/30 rounded-xl border border-border space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-foreground">
                  Periodicidade da Cobrança <span className="text-destructive">*</span>
                </Label>
                <div className="grid grid-cols-2 gap-1.5 bg-background p-1 rounded-lg border border-border">
                  <button
                    type="button"
                    onClick={() => setBillingCycle('MONTHLY')}
                    className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      billingCycle === 'MONTHLY'
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Mensal
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingCycle('YEARLY')}
                    className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      billingCycle === 'YEARLY'
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Anual
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-foreground">
                  Valor Contratado <span className="text-destructive">*</span>
                </Label>
                <Input
                  mask="currency"
                  placeholder="R$ 0,00"
                  value={amountInput}
                  onChange={e => setAmountInput(e.target.value)}
                  disabled={isSubmitting}
                  className="font-semibold text-base tabular-nums"
                  required
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 bg-background rounded-lg border border-primary/20 text-xs">
              <div className="flex items-center gap-2 text-primary font-medium">
                <Calculator className="w-4 h-4 shrink-0" />
                <span>
                  {billingCycle === 'YEARLY'
                    ? 'Valor anual dividido por 12 para cálculo mensal'
                    : 'Valor mensal multiplicado por 12 para cálculo anual'}
                </span>
              </div>
              <div className="flex items-center gap-3 font-semibold tabular-nums shrink-0">
                <div className="text-foreground">
                  <span className="text-muted-foreground font-normal text-[11px] mr-1">Mensal:</span>
                  {maskCurrency(calculatedMonthly)}
                </div>
                <div className="text-foreground">
                  <span className="text-muted-foreground font-normal text-[11px] mr-1">Anual:</span>
                  {maskCurrency(calculatedYearly)}
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-medium text-foreground">
              Período de Vigência <span className="text-destructive">*</span>
            </Label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <div className="space-y-1.5">
                <span className="text-xs text-muted-foreground">Data de Início</span>
                <Input
                  type="date"
                  value={startDate}
                  onChange={e => setStartDate(e.target.value)}
                  disabled={isSubmitting}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <span className="text-xs text-muted-foreground">
                  Data de Término
                </span>
                <Input
                  type="date"
                  value={endDate}
                  onChange={e => setEndDate(e.target.value)}
                  disabled={isSubmitting || isIndeterminate}
                  placeholder={isIndeterminate ? 'Tempo indeterminado' : ''}
                />
              </div>

              <div className="flex items-center gap-2 h-10 pb-2 sm:pb-0">
                <Switch
                  id="indeterminate"
                  checked={isIndeterminate}
                  onCheckedChange={checked => {
                    setIsIndeterminate(checked);
                    if (checked) setEndDate('');
                  }}
                  disabled={isSubmitting}
                />
                <Label htmlFor="indeterminate" className="text-xs cursor-pointer text-muted-foreground whitespace-nowrap">
                  Tempo indeterminado
                </Label>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5 md:col-span-1">
              <Label className="text-xs font-medium text-foreground">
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
              <Label className="text-xs font-medium text-foreground">
                Observações / Cláusulas Chave
              </Label>
              <Textarea
                placeholder="Ex: Renovação automática a cada 12 meses; multa rescisória de 10%..."
                value={notes}
                onChange={e => setNotes(e.target.value)}
                disabled={isSubmitting}
                rows={1}
                className="min-h-[38px] h-[38px] resize-y py-2 text-sm"
              />
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-border">
            <Label className="text-xs font-medium text-foreground flex items-center justify-between">
              <span>Anexo do Contrato</span>
            </Label>

            {isEditing && contract?.fileName && !removeFile && !selectedFile && (
              <div className="flex items-center justify-between p-2.5 bg-muted/50 rounded-lg border border-border">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-primary shrink-0" />
                  <span className="text-xs font-medium truncate" title={contract.fileName}>
                    {contract.fileName}
                  </span>
                  {contract.fileSize && (
                    <span className="text-xs text-muted-foreground shrink-0 tabular-nums">
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10" title="Remover"
                    onClick={() => setRemoveFile(true)}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}

            {selectedFile && (
              <div className="flex items-center justify-between p-2.5 bg-primary/10 rounded-lg border border-primary/30">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-primary shrink-0" />
                  <span className="text-xs font-medium truncate text-primary">
                    {selectedFile.name}
                  </span>
                  <span className="text-xs text-muted-foreground shrink-0 tabular-nums">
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

            {!selectedFile && (!contract?.fileName || removeFile) && (
              <label className="flex flex-col items-center justify-center border border-dashed border-border hover:border-primary/50 rounded-xl p-4 cursor-pointer transition-colors bg-muted/20 hover:bg-muted/40">
                <Upload className="w-5 h-5 text-muted-foreground mb-1" />
                <span className="text-xs font-medium text-foreground">
                  Clique para selecionar o contrato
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

        <DialogFooter className="px-6 py-3.5 border-t border-border bg-muted/20 gap-2.5">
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
