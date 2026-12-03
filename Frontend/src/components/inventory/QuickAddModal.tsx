import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { InventorySearchInput } from "./InventorySearchInput";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowDownToLine, ArrowUpFromLine, Minus, Plus, X, User, FileText, Check, ChevronDown, Smartphone, Laptop, ScanBarcode, Box, Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import { format } from "date-fns";
import { isValidCpf, isValidEmail, isValidPhone } from "@/lib/masks";
import { useAsyncAction } from "@/hooks/useAsyncAction";

interface QuickAddModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  defaultType?: 'IN' | 'OUT';
  defaultIsTransfer?: boolean;
  initialItem?: any | null;
  onPreviewTerm?: (preview: { url: string; fileName: string; title: string; isBlob?: boolean }) => void;
}

export function QuickAddModal({ 
  isOpen, 
  onClose, 
  onSuccess, 
  defaultType = 'IN', 
  defaultIsTransfer = false,
  initialItem = null,
  onPreviewTerm
}: QuickAddModalProps) {
  const [type, setType] = useState<'IN' | 'OUT'>(defaultType);
  const [selectedItem, setSelectedItem] = useState<any | null>(initialItem);
  const [quantity, setQuantity] = useState<number | string>(1);
  const [reason, setReason] = useState("");
  const [isDefective, setIsDefective] = useState(false);
  const [isTransfer, setIsTransfer] = useState(defaultIsTransfer);
  const [recipient, setRecipient] = useState("");
  const [branchId, setBranchId] = useState("");
  const [checkoutDate, setCheckoutDate] = useState(() => format(new Date(), "yyyy-MM-dd'T'HH:mm"));
  const queryClient = useQueryClient();

  // Estados dos Tipos e Campos de Alocação
  const [allocationType, setAllocationType] = useState<'CELULAR_TABLET' | 'NOTEBOOK_DESKTOP' | 'COLETOR' | 'OUTROS'>('OUTROS');
  const [rca, setRca] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [deviceEmail, setDeviceEmail] = useState("");
  const [devicePassword, setDevicePassword] = useState("");
  const [remoteUser, setRemoteUser] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Estados do Termo de Responsabilidade
  const [generateTerm, setGenerateTerm] = useState(false);
  const [termCpf, setTermCpf] = useState("");
  const [termRole, setTermRole] = useState("");
  const [termSector, setTermSector] = useState("");
  const [termEmail, setTermEmail] = useState("");
  const [termPhone, setTermPhone] = useState("");
  const [termSerialOrImei, setTermSerialOrImei] = useState("");
  const [termValue, setTermValue] = useState("");
  const [termCondition, setTermCondition] = useState("Bom estado");
  const [termReturnDate, setTermReturnDate] = useState("");
  const [selectedAccessories, setSelectedAccessories] = useState<string[]>([]);
  const [customAccessory, setCustomAccessory] = useState("");
  const [isAccessoriesOpen, setIsAccessoriesOpen] = useState(false);

  const allInventoryAccessories = [
    "Carregador", "Cabo USB", "Capa de Proteção", "Película", 
    "Carregador / Fonte", "Mochila / Case", "Mouse", "Teclado", 
    "Cabo HDMI", "Filtro de Linha", "Pistola / Grip", 
    "Carregador / Berço", "Cabo de Comunicação", "Bateria Extra"
  ];

  // Busca filiais para associação na saída
  const { data: branches = [] } = useQuery({
    queryKey: ['branches'],
    queryFn: async () => {
      const res = await api.get('/branches');
      return res.data;
    },
    enabled: isOpen,
  });

  useEffect(() => {
    if (isOpen) {
      setType(defaultType);
      setIsTransfer(defaultIsTransfer);
      setCheckoutDate(format(new Date(), "yyyy-MM-dd'T'HH:mm"));
      if (initialItem) {
        setSelectedItem(initialItem);
      } else {
        setSelectedItem(null);
      }
    }
  }, [isOpen, defaultType, defaultIsTransfer, initialItem]);

  const resetForm = () => {
    setType('IN');
    setSelectedItem(null);
    setQuantity(1);
    setReason("");
    setIsDefective(false);
    setIsTransfer(false);
    setRecipient("");
    setBranchId("");
    setCheckoutDate(format(new Date(), "yyyy-MM-dd'T'HH:mm"));
    setAllocationType('OUTROS');
    setRca("");
    setPhoneNumber("");
    setDeviceEmail("");
    setDevicePassword("");
    setRemoteUser("");
    setShowPassword(false);
    setGenerateTerm(false);
    setTermCpf("");
    setTermRole("");
    setTermSector("");
    setTermEmail("");
    setTermPhone("");
    setTermSerialOrImei("");
    setTermValue("");
    setTermCondition("Bom estado");
    setTermReturnDate("");
    setSelectedAccessories([]);
    setCustomAccessory("");
    setIsAccessoriesOpen(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const adjustQty = (amount: number) => {
    setQuantity(prev => {
      const current = typeof prev === 'number' ? prev : parseInt(String(prev), 10) || 1;
      return Math.max(1, current + amount);
    });
  };

  const saveAction = useAsyncAction(async () => {
    if (!selectedItem) {
      toast.error("Selecione um item primeiro!");
      return;
    }
    const numericQty = typeof quantity === 'number' ? quantity : parseInt(String(quantity), 10) || 0;
    if (!Number.isInteger(numericQty) || numericQty <= 0) {
      toast.error("A quantidade deve ser um número inteiro positivo maior que zero!");
      return;
    }
    
    if (type === 'OUT') {
      if (isDefective && selectedItem.qtyDefective < numericQty) {
        toast.error(`Avaria insuficiente. Disponível: ${selectedItem.qtyDefective}`);
        return;
      }
      if (!isDefective && selectedItem.qtyAvailable < numericQty) {
        toast.error(`Quantidade insuficiente em estoque. Disponível: ${selectedItem.qtyAvailable}`);
        return;
      }
      if (isTransfer) {
        if (!recipient.trim()) {
          toast.error("Informe com quem está o item (destinatário)!");
          return;
        }
        if (!branchId || branchId === "none") {
          toast.error("A filial é obrigatória!");
          return;
        }
        if (allocationType === 'CELULAR_TABLET' && phoneNumber.trim() && !isValidPhone(phoneNumber)) {
          toast.error("O número de linha/chip informado é inválido!");
          return;
        }
        if ((allocationType === 'CELULAR_TABLET' || allocationType === 'COLETOR') && deviceEmail.trim() && !isValidEmail(deviceEmail)) {
          toast.error("O E-mail do aparelho informado é inválido!");
          return;
        }
      }
      if (isTransfer && generateTerm) {
        if (branchId === "none" || !branchId) {
          toast.error("A filial é obrigatória ao gerar o termo!");
          return;
        }
        if (!termCpf.trim() || !isValidCpf(termCpf)) {
          toast.error("O CPF do colaborador é obrigatório e deve ser válido!");
          return;
        }
        if (!termEmail.trim() || !isValidEmail(termEmail)) {
          toast.error("O E-mail do colaborador é obrigatório e deve ser válido!");
          return;
        }
        if (!termPhone.trim() || !isValidPhone(termPhone)) {
          toast.error("O Telefone/Contato do colaborador é obrigatório e deve ser válido!");
          return;
        }
        if (!termSerialOrImei.trim()) {
          toast.error("A identificação (Nº de Série / IMEI) é obrigatória ao gerar o termo!");
          return;
        }
      }
    } else if (type === 'IN' && isTransfer) {
      if (selectedItem.qtyInUse < numericQty) {
        toast.error(`Quantidade em uso insuficiente para devolução. Em uso: ${selectedItem.qtyInUse}`);
        return;
      }
    }

    try {
      const res = await api.post('/inventory/transaction', {
        itemId: selectedItem.id,
        type,
        quantity: numericQty,
        reason,
        isDefective,
        isTransfer,
        recipient: type === 'OUT' && isTransfer ? recipient.trim() : undefined,
        branchId: type === 'OUT' && isTransfer && branchId !== 'none' ? branchId : undefined,
        checkoutDate: type === 'OUT' && isTransfer && checkoutDate ? checkoutDate : undefined,
        allocationType: type === 'OUT' && isTransfer ? allocationType : undefined,
        rca: type === 'OUT' && isTransfer && allocationType === 'CELULAR_TABLET' ? rca.trim() || undefined : undefined,
        phoneNumber: type === 'OUT' && isTransfer && allocationType === 'CELULAR_TABLET' ? phoneNumber.trim() || undefined : undefined,
        deviceEmail: type === 'OUT' && isTransfer && (allocationType === 'CELULAR_TABLET' || allocationType === 'COLETOR') ? deviceEmail.trim() || undefined : undefined,
        devicePassword: type === 'OUT' && isTransfer && (allocationType === 'CELULAR_TABLET' || allocationType === 'COLETOR') ? devicePassword.trim() || undefined : undefined,
        remoteUser: type === 'OUT' && isTransfer && allocationType === 'COLETOR' ? remoteUser.trim() || undefined : undefined,
        termData: type === 'OUT' && isTransfer && generateTerm ? {
          generateTerm: true,
          cpf: termCpf.trim(),
          role: termRole.trim() || undefined,
          sector: termSector.trim() || undefined,
          email: termEmail.trim(),
          phone: termPhone.trim(),
          serialOrImei: termSerialOrImei.trim(),
          deviceValue: termValue ? Number(termValue) : undefined,
          chipNumber: allocationType === 'CELULAR_TABLET' ? phoneNumber.trim() || undefined : undefined,
          deviceEmail: (allocationType === 'CELULAR_TABLET' || allocationType === 'COLETOR') ? deviceEmail.trim() || undefined : undefined,
          deliveryCondition: termCondition,
          expectedReturnDate: termReturnDate || undefined,
          accessories: selectedAccessories,
          notes: reason,
        } : undefined
      });
      
      toast.success(type === 'IN' ? 'Entrada registrada com sucesso!' : 'Saída registrada com sucesso!');
      queryClient.invalidateQueries({ queryKey: ['inventoryItems'] });
      queryClient.invalidateQueries({ queryKey: ['inventoryAllocations'] });
      queryClient.invalidateQueries({ queryKey: ['responsibilityTerms'] });

      // Se gerou termo, gera o PDF e abre a pré-visualização no modal integrado
      if (type === 'OUT' && isTransfer && generateTerm && res.data?.term) {
        try {
          const { generateResponsibilityTermPdf } = await import("@/services/reportService");
          if (onPreviewTerm) {
            const result = await generateResponsibilityTermPdf(res.data.term, { preview: true });
            if (result) {
              onPreviewTerm({
                url: result.blobUrl,
                fileName: result.filename,
                title: `Termo de Responsabilidade · ${res.data.term.recipientName || recipient || 'Colaborador'}`,
                isBlob: true,
              });
            }
          } else {
            await generateResponsibilityTermPdf(res.data.term);
          }
        } catch (pdfErr) {
          console.error("Erro ao gerar PDF:", pdfErr);
        }
      }

      if (onSuccess) onSuccess();
      handleClose();
    } catch (error: any) {
      console.error(error);
      toast.error(error.response?.data?.error || "Erro ao registrar transação");
    }
  });

  const isLoading = saveAction.isLoading;
  const handleSave = () => saveAction.execute();

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (isLoading && !open) return;
        if (!open) handleClose();
      }}
    >
      <DialogContent className={cn("sm:max-w-[540px]", !selectedItem ? "overflow-visible overflow-y-visible overflow-x-visible" : "max-h-[90vh] overflow-y-auto overflow-x-hidden")}>
        <DialogHeader>
          <DialogTitle>Lançamento Rápido</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-6 py-4">
          {/* Tipo de Transação */}
          <div className="grid grid-cols-2 gap-1.5 bg-muted/80 border border-border p-1 rounded-lg">
            <button
              type="button"
              onClick={() => setType('IN')}
              className={cn(
                "flex items-center justify-center gap-2 py-2 px-3 rounded-md text-sm font-semibold transition-colors border",
                type === 'IN'
                  ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                  : "bg-transparent border-transparent text-muted-foreground hover:text-foreground hover:bg-background/60"
              )}
            >
              <ArrowDownToLine className={cn("w-4 h-4", type === 'IN' ? "text-white" : "text-emerald-600 dark:text-emerald-400")} />
              Entrada
            </button>
            <button
              type="button"
              onClick={() => setType('OUT')}
              className={cn(
                "flex items-center justify-center gap-2 py-2 px-3 rounded-md text-sm font-semibold transition-colors border",
                type === 'OUT'
                  ? "bg-rose-600 text-white border-rose-600 shadow-xs"
                  : "bg-transparent border-transparent text-muted-foreground hover:text-foreground hover:bg-background/60"
              )}
            >
              <ArrowUpFromLine className={cn("w-4 h-4", type === 'OUT' ? "text-white" : "text-rose-600 dark:text-rose-400")} />
              Saída
            </button>
          </div>

          {/* Seleção do Item */}
          <div className="space-y-2">
            <Label>Item <span className="text-destructive ml-0.5">*</span></Label>
            {!selectedItem ? (
              <InventorySearchInput onSelect={setSelectedItem} />
            ) : (
              <div className="flex items-center justify-between p-3 border rounded-md bg-muted/30">
                <div className="flex flex-col">
                  <span className="text-sm font-medium">{selectedItem.name}</span>
                  <span className="text-xs text-muted-foreground">
                    Estoque Atual: {selectedItem.qtyAvailable}
                  </span>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setSelectedItem(null)} className="h-8 w-8 text-muted-foreground hover:text-destructive">
                  <X className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>

          {/* Quantidade (Só mostra se tiver item selecionado) */}
          {selectedItem && (
            <div className="space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <Label>Quantidade <span className="text-destructive ml-0.5">*</span></Label>
              
              <div className="flex items-center gap-3">
                <Button variant="outline" size="icon" onClick={() => adjustQty(-1)} disabled={Number(quantity) <= 1} className="h-12 w-12 shrink-0">
                  <Minus className="h-6 w-6" />
                </Button>
                
                <div className="relative flex-1">
                  <Input 
                    mask="numeric" 
                    value={quantity}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/\D/g, '');
                      if (raw === '') {
                        setQuantity('');
                        return;
                      }
                      setQuantity(parseInt(raw, 10));
                    }}
                    onBlur={() => {
                      if (!quantity || Number(quantity) < 1) {
                        setQuantity(1);
                      }
                    }}
                    className="text-center text-xl font-bold h-12"
                  />
                </div>

                <Button variant="outline" size="icon" onClick={() => adjustQty(1)} className="h-12 w-12 shrink-0">
                  <Plus className="h-6 w-6" />
                </Button>
              </div>

              {/* Multiplicadores Rápidos */}
              <div className="flex gap-2 justify-center">
                <Button variant="secondary" size="sm" onClick={() => adjustQty(5)} className="flex-1">+5</Button>
                <Button variant="secondary" size="sm" onClick={() => adjustQty(10)} className="flex-1">+10</Button>
                <Button variant="secondary" size="sm" onClick={() => adjustQty(50)} className="flex-1">+50</Button>
              </div>

              {/* Opções Avançadas */}
              <div className="flex flex-col gap-3 py-2 border-y mt-2 border-border/50">
                <div className="flex items-center space-x-2">
                  <Checkbox 
                    id="isDefective" 
                    checked={isDefective} 
                    onCheckedChange={(c) => setIsDefective(c as boolean)} 
                  />
                  <Label htmlFor="isDefective" className="text-sm font-medium cursor-pointer">
                    Item com Com Avaria
                  </Label>
                </div>
                
                <div className="flex items-center space-x-2">
                  <Checkbox 
                    id="isTransfer" 
                    checked={isTransfer} 
                    onCheckedChange={(c) => setIsTransfer(c as boolean)} 
                  />
                  <Label htmlFor="isTransfer" className="text-sm font-medium cursor-pointer text-muted-foreground">
                    {type === 'IN' ? 'Devolução de Uso' : 'Alocação em Uso'}
                  </Label>
                </div>

                {type === 'OUT' && isTransfer && (
                  <div className="p-3 bg-primary/5 rounded-lg border border-primary/20 space-y-3.5 mt-1 animate-in fade-in slide-in-from-top-1 duration-200">
                    {/* Seletor de Tipo de Alocação */}
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-foreground">Tipo de Alocação</Label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {[
                          { id: 'CELULAR_TABLET', label: 'Celular / Tablet', icon: Smartphone },
                          { id: 'NOTEBOOK_DESKTOP', label: 'Notebook / PC', icon: Laptop },
                          { id: 'COLETOR', label: 'Coletor', icon: ScanBarcode },
                          { id: 'OUTROS', label: 'Outros', icon: Box },
                        ].map((opt) => {
                          const IconComp = opt.icon;
                          const isSelected = allocationType === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setAllocationType(opt.id as any)}
                              className={cn(
                                "flex flex-col items-center justify-center p-2 rounded-lg border text-center transition-all cursor-pointer gap-1",
                                isSelected
                                  ? "bg-primary/10 border-primary text-primary font-semibold shadow-xs"
                                  : "bg-background border-border text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                              )}
                            >
                              <IconComp className={cn("w-4 h-4", isSelected ? "text-primary" : "text-muted-foreground")} />
                              <span className="text-[11px] leading-tight">{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Campos Padrão (Sempre Visíveis) */}
                    <div className="space-y-1">
                      <Label htmlFor="quickRecipient" className="text-xs font-semibold text-primary flex items-center gap-1">
                        <User className="w-3.5 h-3.5" />
                        Destinatário <span className="text-destructive ml-0.5">*</span>
                      </Label>
                      <Input
                        id="quickRecipient"
                        placeholder="Ex: Carlos Silva (Faturamento), João..."
                        value={recipient}
                        onChange={(e) => setRecipient(e.target.value)}
                        className="h-9 text-sm bg-background"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-xs">Filial <span className="text-destructive ml-0.5">*</span></Label>
                        <Select value={branchId} onValueChange={setBranchId}>
                          <SelectTrigger className="h-8 text-xs bg-background">
                            <SelectValue placeholder="Selecione uma filial..." />
                          </SelectTrigger>
                          <SelectContent>
                            {branches.map((b: any) => (
                              <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs">Data e Hora da Saída</Label>
                        <Input
                          type="datetime-local"
                          value={checkoutDate}
                          onChange={(e) => setCheckoutDate(e.target.value)}
                          className="h-8 text-xs bg-background"
                        />
                      </div>
                    </div>

                    {/* Campos Dinâmicos: Celular / Tablet */}
                    {allocationType === 'CELULAR_TABLET' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-lg bg-background border border-border">
                        <div className="space-y-1">
                          <Label className="text-xs font-medium">RCA</Label>
                          <Input
                            placeholder="Ex: 1234"
                            value={rca}
                            onChange={(e) => setRca(e.target.value)}
                            className="h-8 text-xs bg-background"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs font-medium">Linha / Chip do Aparelho</Label>
                          <Input
                            mask="phone"
                            placeholder="(86) 99999-9999"
                            value={phoneNumber}
                            onChange={(e) => setPhoneNumber(e.target.value)}
                            className="h-8 text-xs bg-background"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs font-medium">E-mail do Aparelho</Label>
                          <Input
                            type="email"
                            placeholder="aparelho@serrana.agr.br"
                            value={deviceEmail}
                            onChange={(e) => setDeviceEmail(e.target.value)}
                            className="h-8 text-xs bg-background"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs font-medium">Senha do E-mail</Label>
                          <div className="relative">
                            <Input
                              type={showPassword ? "text" : "password"}
                              placeholder="Senha do e-mail..."
                              value={devicePassword}
                              onChange={(e) => setDevicePassword(e.target.value)}
                              className="h-8 text-xs pr-8 bg-background"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              className="absolute right-2 top-2 text-muted-foreground hover:text-foreground"
                            >
                              {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Campos Dinâmicos: Coletor */}
                    {allocationType === 'COLETOR' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-lg bg-background border border-border">
                        <div className="space-y-1 sm:col-span-2">
                          <Label className="text-xs font-medium">Usuário Remoto</Label>
                          <Input
                            placeholder="Ex: coletor01, user.remote..."
                            value={remoteUser}
                            onChange={(e) => setRemoteUser(e.target.value)}
                            className="h-8 text-xs bg-background"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs font-medium">E-mail do Coletor</Label>
                          <Input
                            type="email"
                            placeholder="coletor@serrana.agr.br"
                            value={deviceEmail}
                            onChange={(e) => setDeviceEmail(e.target.value)}
                            className="h-8 text-xs bg-background"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs font-medium">Senha do E-mail</Label>
                          <div className="relative">
                            <Input
                              type={showPassword ? "text" : "password"}
                              placeholder="Senha do e-mail..."
                              value={devicePassword}
                              onChange={(e) => setDevicePassword(e.target.value)}
                              className="h-8 text-xs pr-8 bg-background"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              className="absolute right-2 top-2 text-muted-foreground hover:text-foreground"
                            >
                              {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Opção para Gerar Termo de Responsabilidade */}
                    <div className="pt-2 border-t border-primary/20 space-y-3">
                      <div className="flex items-center space-x-2">
                        <Checkbox 
                          id="quickGenerateTerm" 
                          checked={generateTerm} 
                          onCheckedChange={(c) => setGenerateTerm(c as boolean)} 
                        />
                        <Label htmlFor="quickGenerateTerm" className="text-xs font-semibold cursor-pointer text-primary flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5" />
                          Gerar Termo de Responsabilidade e Posse
                        </Label>
                      </div>

                      {generateTerm && (
                        <div className="p-3 bg-primary/5 rounded-lg border border-primary/20 space-y-3 animate-in fade-in slide-in-from-top-1 duration-200">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div className="space-y-1">
                              <Label className="text-[11px] font-semibold">CPF do Recebedor <span className="text-destructive ml-0.5">*</span></Label>
                              <Input
                                mask="cpf"
                                placeholder="000.000.000-00"
                                value={termCpf}
                                onChange={(e) => setTermCpf(e.target.value)}
                                className="h-8 text-xs bg-background"
                                required
                              />
                            </div>

                            <div className="space-y-1">
                              <Label className="text-[11px] font-semibold">Cargo / Função</Label>
                              <Input
                                placeholder="Ex: Supervisor, Operador..."
                                value={termRole}
                                onChange={(e) => setTermRole(e.target.value)}
                                className="h-8 text-xs bg-background"
                              />
                            </div>

                            <div className="space-y-1">
                              <Label className="text-[11px] font-semibold">Setor / Departamento</Label>
                              <Input
                                placeholder="Ex: Logística, Vendas..."
                                value={termSector}
                                onChange={(e) => setTermSector(e.target.value)}
                                className="h-8 text-xs bg-background"
                              />
                            </div>

                            <div className="space-y-1">
                              <Label className="text-[11px] font-semibold">Telefone / Contato do Colaborador <span className="text-destructive ml-0.5">*</span></Label>
                              <Input
                                mask="phone"
                                placeholder="Ex: (86) 99999-9999"
                                value={termPhone}
                                onChange={(e) => setTermPhone(e.target.value)}
                                className="h-8 text-xs bg-background"
                                required
                              />
                            </div>

                            <div className="space-y-1 sm:col-span-2">
                              <Label className="text-[11px] font-semibold">E-mail do Colaborador <span className="text-destructive ml-0.5">*</span></Label>
                              <Input
                                type="email"
                                placeholder="colaborador@serrana.agr.br"
                                value={termEmail}
                                onChange={(e) => setTermEmail(e.target.value)}
                                className="h-8 text-xs bg-background"
                                required
                              />
                            </div>



                            <div className="space-y-1">
                              <Label className="text-[11px] font-semibold">Nº de Série / IMEI / Cód. Barras <span className="text-destructive ml-0.5">*</span></Label>
                              <Input
                                placeholder="Identificador único..."
                                value={termSerialOrImei}
                                onChange={(e) => setTermSerialOrImei(e.target.value)}
                                className="h-8 text-xs bg-background"
                                required
                              />
                            </div>

                            <div className="space-y-1">
                              <Label className="text-[11px] font-semibold">Valor Estimado</Label>
                              <Input
                                type="number"
                                step="0.01"
                                placeholder="Ex: 1500.00"
                                value={termValue}
                                onChange={(e) => setTermValue(e.target.value)}
                                className="h-8 text-xs bg-background"
                              />
                            </div>

                            <div className="space-y-1">
                              <Label className="text-[11px] font-semibold">Condição de Entrega</Label>
                              <Select value={termCondition} onValueChange={setTermCondition}>
                                <SelectTrigger className="h-8 text-xs bg-background">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="Novo / Lacrado">Novo / Lacrado</SelectItem>
                                  <SelectItem value="Excelente estado">Excelente estado</SelectItem>
                                  <SelectItem value="Bom estado">Bom estado</SelectItem>
                                  <SelectItem value="Com avaria leve">Com avaria leve</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>

                            <div className="space-y-1">
                              <Label className="text-[11px] font-semibold">Previsão de Devolução</Label>
                              <Input
                                type="date"
                                value={termReturnDate}
                                onChange={(e) => setTermReturnDate(e.target.value)}
                                className="h-8 text-xs bg-background"
                              />
                            </div>
                          </div>

                          {/* Seção de Acessórios Inclusos (Accordion Colapsável) */}
                          <div className="pt-2 border-t border-primary/10">
                            <button
                              type="button"
                              onClick={() => setIsAccessoriesOpen(!isAccessoriesOpen)}
                              className="flex items-center justify-between w-full py-1 text-[11px] font-semibold text-primary hover:text-primary/80 transition-colors"
                            >
                              <span className="flex items-center gap-1.5">
                                Acessórios Inclusos
                              </span>
                              <ChevronDown className={cn("w-4 h-4 transition-transform duration-200", isAccessoriesOpen && "rotate-180")} />
                            </button>

                            {isAccessoriesOpen && (
                              <div className="space-y-2 pt-2 animate-in fade-in duration-150">
                                <div className="flex flex-wrap gap-1.5">
                                  {[...allInventoryAccessories, ...selectedAccessories.filter(a => !allInventoryAccessories.includes(a))].map((acc) => {
                                    const isSelected = selectedAccessories.includes(acc);
                                    return (
                                      <button
                                        key={acc}
                                        type="button"
                                        onClick={() => {
                                          if (isSelected) {
                                            setSelectedAccessories(selectedAccessories.filter(a => a !== acc));
                                          } else {
                                            setSelectedAccessories([...selectedAccessories, acc]);
                                          }
                                        }}
                                        className={cn(
                                          "px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors flex items-center gap-1",
                                          isSelected
                                            ? "bg-primary text-primary-foreground border-primary"
                                            : "bg-muted/40 text-muted-foreground border-border hover:border-primary/40"
                                        )}
                                      >
                                        {isSelected && <Check className="w-3 h-3" />}
                                        {acc}
                                      </button>
                                    );
                                  })}
                                </div>

                                {/* Adicionar acessório customizado */}
                                <div className="flex gap-2 items-center pt-1">
                                  <Input
                                    placeholder="Adicionar outro acessório..."
                                    value={customAccessory}
                                    onChange={(e) => setCustomAccessory(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        const val = customAccessory.trim();
                                        if (val && !selectedAccessories.includes(val)) {
                                          setSelectedAccessories([...selectedAccessories, val]);
                                          setCustomAccessory("");
                                        }
                                      }
                                    }}
                                    className="h-7 text-xs flex-1"
                                  />
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => {
                                      const val = customAccessory.trim();
                                      if (val && !selectedAccessories.includes(val)) {
                                        setSelectedAccessories([...selectedAccessories, val]);
                                        setCustomAccessory("");
                                      }
                                    }}
                                    className="h-7 text-xs px-2.5"
                                  >
                                    <Plus className="w-3 h-3 mr-1" />
                                    Adicionar
                                  </Button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2 pt-2">
                <Label>Motivo / Observação</Label>
                <Textarea 
                  placeholder={type === 'IN' ? "Ex: Nota Fiscal 1234, Devolução..." : "Ex: Troca para usuário João, Descarte..."}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={2}
                />
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 mt-2">
          <Button variant="outline" onClick={handleClose} disabled={isLoading}>
            Cancelar
          </Button>
          <Button 
            onClick={handleSave} 
            disabled={!selectedItem}
            loading={isLoading}
            loadingText="Salvando..."
            className={type === 'IN' ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"}
          >
            {type === 'IN' ? "Confirmar Entrada" : "Confirmar Saída"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
