import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Plus,
  Search,
  Eye,
  Copy,
  MoreVertical,
  Lock as LockIcon,
  Edit,
  Trash,
  EyeOff,
  Check,
  FileText,
  Filter,
  ExternalLink,
  Users,
  Tags,
  Shield,
  FolderKey,
  Settings2,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { atomicCache } from "@/lib/cacheUtils";
import { toast } from "sonner";
import { copyToClipboard } from "@/lib/clipboard";
import { DataTablePagination, usePagination } from "@/components/common/DataTablePagination";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DetailsModal } from "@/components/ui/details-modal";
import { AnimatedTabs } from "@/components/ui/animated-tabs";
import { isValidUrl } from "@/lib/masks";
import { useAllPermissions } from "@/hooks/usePermissions";
import { useAuth } from "@/store/useAuth";
import { cn } from "@/lib/utils";
import { VaultModal } from "@/components/passwords/VaultModal";
import { VaultMembersModal } from "@/components/passwords/VaultMembersModal";
import { VaultCategoriesModal } from "@/components/passwords/VaultCategoriesModal";
import { AdminVaultsPanel } from "@/components/passwords/AdminVaultsPanel";
import type {
  PasswordCategoryItem,
  PasswordItem,
  PasswordVault,
  VaultRole,
} from "@/types";

interface MyVaultsResponse {
  vaults: PasswordVault[];
  canCreateSectorVault: boolean;
  canCreateSharedVault: boolean;
}

const VAULT_ROLE_LABEL: Record<VaultRole, string> = {
  MANAGER: "Gerente",
  EDITOR: "Editor",
  VIEWER: "Visualizador",
};

export function Passwords() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { isSystemAdmin, department } = useAllPermissions();

  const [adminTab, setAdminTab] = useState<"mine" | "admin">("mine");
  const [activeVaultId, setActiveVaultId] = useState<string>("");

  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPwd, setEditingPwd] = useState<PasswordItem | null>(null);
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showModalPassword, setShowModalPassword] = useState(false);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedPassword, setSelectedPassword] = useState<PasswordItem | null>(null);
  const [pwdToDelete, setPwdToDelete] = useState<string | null>(null);

  const [vaultModalOpen, setVaultModalOpen] = useState(false);
  const [vaultToEdit, setVaultToEdit] = useState<PasswordVault | null>(null);
  const [membersModalOpen, setMembersModalOpen] = useState(false);
  const [categoriesModalOpen, setCategoriesModalOpen] = useState(false);

  const [customCategoryMode, setCustomCategoryMode] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");

  const [formData, setFormData] = useState({
    title: "",
    username: "",
    password: "",
    url: "",
    notes: "",
    categoryId: "",
  });

  const { data: vaultsData, isLoading: loadingVaults } = useQuery<MyVaultsResponse>({
    queryKey: ["password-vaults", "mine"],
    queryFn: async () => {
      const res = await api.get("/password-vaults/mine");
      return res.data;
    },
  });

  const vaults = vaultsData?.vaults ?? [];
  const canCreateSectorVault = Boolean(vaultsData?.canCreateSectorVault);

  // Sincroniza activeVaultId com URL (?vault=...) ou primeiro cofre disponível (consome ?vault uma única vez)
  useEffect(() => {
    if (loadingVaults) return;

    const vaultParam = searchParams.get("vault");
    if (vaultParam) {
      if (vaults.some((v) => v.id === vaultParam)) {
        if (activeVaultId !== vaultParam) {
          setActiveVaultId(vaultParam);
          setCategoryFilter("ALL");
          setShowPasswords({});
        }
        if (isSystemAdmin && adminTab !== "mine") {
          setAdminTab("mine");
        }
      }

      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete("vault");
      setSearchParams(nextParams, { replace: true });
      return;
    }

    if (vaults.length === 0) {
      if (activeVaultId) setActiveVaultId("");
      return;
    }

    if (!activeVaultId || !vaults.some((v) => v.id === activeVaultId)) {
      setActiveVaultId(vaults[0].id);
      setCategoryFilter("ALL");
    }
  }, [loadingVaults, vaults, activeVaultId, searchParams, setSearchParams, isSystemAdmin, adminTab]);

  const activeVault = useMemo(
    () => vaults.find((v) => v.id === activeVaultId) || null,
    [vaults, activeVaultId]
  );

  const myRole = activeVault?.myRole;
  const canCreateOrEdit = myRole === "MANAGER" || myRole === "EDITOR";
  const canDelete = myRole === "MANAGER";
  const isManager = myRole === "MANAGER";

  const handleSelectVault = (vaultId: string) => {
    if (vaultId === activeVaultId) return;
    setActiveVaultId(vaultId);
    setCategoryFilter("ALL");
    setShowPasswords({});
  };

  const { data: categories = [] } = useQuery<PasswordCategoryItem[]>({
    queryKey: ["password-categories", activeVaultId],
    queryFn: async () => {
      const res = await api.get(`/password-vaults/${activeVaultId}/categories`);
      return res.data;
    },
    enabled: Boolean(activeVaultId),
  });

  const { data: passwords = [], isLoading: loadingPasswords } = useQuery<PasswordItem[]>({
    queryKey: ["passwords", activeVaultId],
    queryFn: async () => {
      const res = await api.get("/passwords", { params: { vaultId: activeVaultId } });
      return res.data;
    },
    enabled: Boolean(activeVaultId),
  });

  // Deep-link ?view=<pwdId> (somente leitura, inclusive para VIEWER; limpa sempre após concluir)
  useEffect(() => {
    if (loadingVaults) return;

    const viewId = searchParams.get("view");
    if (!viewId) return;

    const vaultParam = searchParams.get("vault");
    if (vaultParam) return;

    if (vaults.length === 0) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete("view");
      setSearchParams(nextParams, { replace: true });
      return;
    }

    if (!activeVaultId || loadingPasswords) return;

    const pwd = passwords.find((p) => p.id === viewId);
    if (pwd) {
      setSelectedPassword(pwd);
      setDetailsModalOpen(true);
    }

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("view");
    setSearchParams(nextParams, { replace: true });
  }, [loadingVaults, vaults.length, activeVaultId, loadingPasswords, passwords, searchParams, setSearchParams]);

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await api.post("/passwords", data);
      return res.data;
    },
    onSuccess: (newItem) => {
      if (newItem) {
        atomicCache.addItem(queryClient, ["passwords", activeVaultId], newItem);
      } else {
        queryClient.invalidateQueries({ queryKey: ["passwords", activeVaultId] });
      }
      queryClient.invalidateQueries({ queryKey: ["password-vaults", "mine"] });
      queryClient.invalidateQueries({ queryKey: ["password-categories", activeVaultId] });
      toast.success("Credencial adicionada com sucesso!");
      setIsModalOpen(false);
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || "Erro ao criar credencial.");
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await api.put(`/passwords/${editingPwd?.id}`, data);
      return res.data || { ...editingPwd, ...data };
    },
    onSuccess: (updatedItem) => {
      atomicCache.updateItem(queryClient, ["passwords", activeVaultId], updatedItem);
      queryClient.invalidateQueries({ queryKey: ["password-categories", activeVaultId] });
      toast.success("Credencial atualizada!");
      setIsModalOpen(false);
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || "Erro ao atualizar credencial.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/passwords/${id}`);
      return id;
    },
    onSuccess: (deletedId) => {
      atomicCache.removeItem(queryClient, ["passwords", activeVaultId], deletedId);
      queryClient.invalidateQueries({ queryKey: ["password-vaults", "mine"] });
      queryClient.invalidateQueries({ queryKey: ["password-categories", activeVaultId] });
      toast.success("Credencial deletada com sucesso.");
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || "Erro ao excluir credencial.");
    },
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeVaultId) return;

    if (formData.url.trim() && !isValidUrl(formData.url.trim())) {
      toast.error("URL inválida! Deve começar com http:// ou https://");
      return;
    }

    let finalCategoryId = formData.categoryId;

    if (customCategoryMode && newCategoryName.trim()) {
      try {
        const res = await api.post(`/password-vaults/${activeVaultId}/categories`, {
          name: newCategoryName.trim(),
        });
        finalCategoryId = res.data.id;
        queryClient.invalidateQueries({ queryKey: ["password-categories", activeVaultId] });
      } catch (err: any) {
        toast.error(err?.response?.data?.error || "Erro ao criar a nova categoria.");
        return;
      }
    }

    if (!finalCategoryId) {
      toast.error("Selecione ou crie uma categoria.");
      return;
    }

    if (editingPwd) {
      updateMutation.mutate({
        ...formData,
        categoryId: finalCategoryId,
      });
    } else {
      createMutation.mutate({
        ...formData,
        vaultId: activeVaultId,
        categoryId: finalCategoryId,
      });
    }
  };

  const handleEdit = (pwd: PasswordItem) => {
    setEditingPwd(pwd);
    setFormData({
      title: pwd.title,
      username: pwd.username || "",
      password: pwd.password,
      url: pwd.url || "",
      notes: pwd.notes || "",
      categoryId: pwd.categoryId,
    });
    setShowModalPassword(false);
    setCustomCategoryMode(false);
    setNewCategoryName("");
    setIsModalOpen(true);
  };

  const openNewModal = () => {
    setEditingPwd(null);
    setFormData({
      title: "",
      username: "",
      password: "",
      url: "",
      notes: "",
      categoryId: categories[0]?.id || "",
    });
    setShowModalPassword(false);
    setCustomCategoryMode(categories.length === 0);
    setNewCategoryName("");
    setIsModalOpen(true);
  };

  const togglePasswordVisibility = (id: string) => {
    setShowPasswords((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopy = async (text: string, id: string, message = "Copiado com sucesso!") => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedId(id);
      toast.success(message);
      setTimeout(() => {
        setCopiedId(null);
      }, 2000);
    } else {
      toast.error("Erro ao copiar para a área de transferência.");
    }
  };

  const filteredPasswords = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return passwords.filter((p) => {
      const matchesSearch =
        p.title.toLowerCase().includes(q) ||
        (p.url && p.url.toLowerCase().includes(q)) ||
        (p.username && p.username.toLowerCase().includes(q)) ||
        (p.category?.name && p.category.name.toLowerCase().includes(q));
      const matchesCategory = categoryFilter === "ALL" || p.categoryId === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [passwords, searchTerm, categoryFilter]);

  const {
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedPasswords,
  } = usePagination(filteredPasswords, 10);

  const showMineContent = !isSystemAdmin || adminTab === "mine";

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Senhas e Credenciais
          </h1>
        </div>

        {showMineContent && (
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {canCreateSectorVault && !isSystemAdmin && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setVaultToEdit(null);
                  setVaultModalOpen(true);
                }}
              >
                <FolderKey className="w-4 h-4 mr-1.5" />
                Novo Cofre do Setor
              </Button>
            )}
            {activeVault && canCreateOrEdit && (
              <Button onClick={openNewModal} size="sm" className="w-full sm:w-auto shrink-0">
                <Plus className="w-4 h-4 mr-1.5" />
                Nova Credencial
              </Button>
            )}
          </div>
        )}
      </div>

      {isSystemAdmin && (
        <AnimatedTabs
          variant="underline"
          layoutId="passwords-admin-tabs"
          activeTab={adminTab}
          onChange={(tab) => setAdminTab(tab as "mine" | "admin")}
          tabs={[
            { id: "mine", label: "Meus Cofres", icon: <LockIcon className="w-4 h-4" /> },
            { id: "admin", label: "Governança de Cofres", icon: <Shield className="w-4 h-4" /> },
          ]}
        />
      )}

      {isSystemAdmin && adminTab === "admin" ? (
        <AdminVaultsPanel />
      ) : loadingVaults ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Carregando cofres...
          </CardContent>
        </Card>
      ) : vaults.length === 0 ? (
        <Card>
          <CardContent className="py-12 px-6 flex flex-col items-center justify-center text-center gap-3">
            <div className="w-11 h-11 rounded-lg border border-border bg-muted/40 flex items-center justify-center text-muted-foreground">
              <LockIcon className="w-5 h-5" />
            </div>
            <div className="space-y-1 max-w-md">
              <h2 className="text-base font-semibold text-foreground">
                Você ainda não participa de nenhum cofre
              </h2>
              <p className="text-sm text-muted-foreground">
                O acesso às credenciais é estritamente restrito aos membros explícitos de cada cofre.
                Solicite inclusão ao gerente do cofre do seu setor.
              </p>
            </div>
            {isSystemAdmin && (
              <Button
                variant="outline"
                size="sm"
                className="mt-1"
                onClick={() => setAdminTab("admin")}
              >
                <Shield className="w-4 h-4 mr-1.5" />
                Ir para Governança de Cofres
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Seletor Inteligente / Cabeçalho do Cofre Ativo */}
          <div className="flex flex-col gap-3">
            {vaults.length >= 2 && (
              <div className="flex flex-wrap items-center gap-2">
                {vaults.map((v) => {
                  const isActive = v.id === activeVaultId;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => handleSelectVault(v.id)}
                      className={cn(
                        "inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium transition-colors",
                        isActive
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-card text-foreground border-border hover:bg-muted/60"
                      )}
                    >
                      {v.isShared ? (
                        <Users className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <LockIcon className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{v.name}</span>
                      <span
                        className={cn(
                          "px-1.5 py-0.5 rounded text-[11px] tabular-nums",
                          isActive
                            ? "bg-primary-foreground/20 text-primary-foreground"
                            : "bg-muted text-muted-foreground"
                        )}
                      >
                        {v._count.passwords}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {activeVault && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card px-4 py-3 rounded-lg border border-border">
                <div className="flex items-center gap-2.5 flex-wrap min-w-0">
                  {vaults.length === 1 && (
                    <Badge variant="outline" className="gap-1.5 py-1 px-2.5 text-xs font-semibold">
                      {activeVault.isShared ? (
                        <Users className="w-3.5 h-3.5 text-primary" />
                      ) : (
                        <LockIcon className="w-3.5 h-3.5 text-primary" />
                      )}
                      {activeVault.name}
                    </Badge>
                  )}
                  <Badge variant="secondary" className="text-xs">
                    {VAULT_ROLE_LABEL[activeVault.myRole]}
                  </Badge>
                  {activeVault.isShared ? (
                    <span className="text-xs text-muted-foreground">
                      Compartilhado
                      {activeVault.allDepartments
                        ? " · Todos os setores"
                        : activeVault.allowedDepartments.length > 0
                        ? ` · ${activeVault.allowedDepartments.map((d) => d.name).join(", ")}`
                        : ""}
                    </span>
                  ) : (
                    activeVault.department?.name && (
                      <span className="text-xs text-muted-foreground">
                        Setor {activeVault.department.name}
                      </span>
                    )
                  )}
                </div>

                {(canCreateOrEdit || isManager) && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {canCreateOrEdit && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 text-xs"
                        onClick={() => setCategoriesModalOpen(true)}
                      >
                        <Tags className="w-3.5 h-3.5 mr-1.5" />
                        Categorias
                      </Button>
                    )}
                    {isManager && (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8 text-xs"
                          onClick={() => setMembersModalOpen(true)}
                        >
                          <Users className="w-3.5 h-3.5 mr-1.5" />
                          Membros ({activeVault._count.members})
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8 text-xs"
                          onClick={() => {
                            setVaultToEdit(activeVault);
                            setVaultModalOpen(true);
                          }}
                        >
                          <Settings2 className="w-3.5 h-3.5 mr-1.5" />
                          Editar Cofre
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Barra de Filtros Avançados */}
          <div className="flex flex-col gap-3 bg-card p-3 rounded-lg border">
            <div className="flex items-center gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar por título, usuário ou URL..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9 w-full h-9 text-xs"
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                className="h-9 text-xs flex items-center gap-2 shrink-0"
                onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
              >
                <Filter className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Filtros Avançados</span>
              </Button>
            </div>

            {showAdvancedFilters && (
              <div className="flex flex-wrap items-center gap-3 animate-in slide-in-from-top-2 pt-1">
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger className="flex-1 min-w-[150px] h-9 text-xs bg-background">
                    <SelectValue placeholder="Categoria" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Todas as Categorias</SelectItem>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {(searchTerm || categoryFilter !== "ALL") && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSearchTerm("");
                      setCategoryFilter("ALL");
                    }}
                    className="text-muted-foreground hover:text-foreground h-9 text-xs"
                  >
                    Limpar filtros
                  </Button>
                )}
              </div>
            )}
          </div>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Título</TableHead>
                    <TableHead className="hidden md:table-cell">Link</TableHead>
                    <TableHead className="hidden sm:table-cell">Categoria</TableHead>
                    <TableHead>Usuário</TableHead>
                    <TableHead>Senha</TableHead>
                    <TableHead className="hidden lg:table-cell">Anotações</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loadingPasswords ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                        Carregando credenciais...
                      </TableCell>
                    </TableRow>
                  ) : filteredPasswords.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                        Nenhuma credencial encontrada neste cofre.
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedPasswords.map((pwd) => (
                      <TableRow
                        key={pwd.id}
                        className="cursor-pointer hover:bg-muted/50 transition-colors"
                        onClick={(e) => {
                          const target = e.target as HTMLElement;
                          if (target.closest('button, a, input, [role="menuitem"], .no-row-click')) return;
                          setSelectedPassword(pwd);
                          setDetailsModalOpen(true);
                        }}
                      >
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <LockIcon className="w-4 h-4 text-primary shrink-0" />
                            <div>{pwd.title}</div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden md:table-cell" onClick={(e) => e.stopPropagation()}>
                          {pwd.url ? (
                            <div className="flex items-center gap-1.5 max-w-[200px]">
                              <a
                                href={
                                  pwd.url.startsWith("http://") || pwd.url.startsWith("https://")
                                    ? pwd.url
                                    : `https://${pwd.url}`
                                }
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-primary hover:underline truncate inline-flex items-center gap-1 max-w-[150px]"
                                title={pwd.url}
                              >
                                <span className="truncate">{pwd.url.replace(/^https?:\/\//i, "")}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </a>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6 shrink-0"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCopy(pwd.url!, `url-${pwd.id}`, "Link copiado!");
                                }}
                                title="Copiar link"
                              >
                                {copiedId === `url-${pwd.id}` ? (
                                  <Check className="w-3 h-3 text-emerald-500" />
                                ) : (
                                  <Copy className="w-3 h-3 text-muted-foreground" />
                                )}
                              </Button>
                            </div>
                          ) : (
                            <span className="text-muted-foreground text-xs">-</span>
                          )}
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          <Badge variant="outline">{pwd.category?.name}</Badge>
                        </TableCell>
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          {pwd.username ? (
                            <div className="flex items-center gap-1.5">
                              <span
                                className="text-xs font-medium text-foreground truncate max-w-[140px]"
                                title={pwd.username}
                              >
                                {pwd.username}
                              </span>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6 shrink-0"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCopy(pwd.username!, `user-${pwd.id}`, "Usuário copiado!");
                                }}
                                title="Copiar usuário"
                              >
                                {copiedId === `user-${pwd.id}` ? (
                                  <Check className="w-3 h-3 text-emerald-500" />
                                ) : (
                                  <Copy className="w-3 h-3 text-muted-foreground" />
                                )}
                              </Button>
                            </div>
                          ) : (
                            <span className="text-muted-foreground text-xs">-</span>
                          )}
                        </TableCell>
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono bg-muted px-2 py-1 rounded text-sm w-32 truncate">
                              {showPasswords[pwd.id] ? pwd.password : "••••••••••••"}
                            </span>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 shrink-0"
                              onClick={(e) => {
                                e.stopPropagation();
                                togglePasswordVisibility(pwd.id);
                              }}
                              title={showPasswords[pwd.id] ? "Ocultar senha" : "Ver senha"}
                            >
                              {showPasswords[pwd.id] ? (
                                <EyeOff className="w-3 h-3 text-muted-foreground" />
                              ) : (
                                <Eye className="w-3 h-3 text-muted-foreground" />
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 shrink-0"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCopy(
                                  pwd.password,
                                  `pwd-${pwd.id}`,
                                  "Senha copiada para a área de transferência!"
                                );
                              }}
                              title="Copiar senha"
                            >
                              {copiedId === `pwd-${pwd.id}` ? (
                                <Check className="w-3 h-3 text-emerald-500" />
                              ) : (
                                <Copy className="w-3 h-3 text-muted-foreground" />
                              )}
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell className="hidden lg:table-cell">
                          <div className="max-w-[200px] truncate text-xs text-muted-foreground">
                            {pwd.notes || "-"}
                          </div>
                        </TableCell>
                        <TableCell
                          className="text-right no-row-click"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <MoreVertical className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onClick={() => {
                                  setSelectedPassword(pwd);
                                  setDetailsModalOpen(true);
                                }}
                                className="cursor-pointer"
                              >
                                <FileText className="w-4 h-4 mr-2" /> Detalhes
                              </DropdownMenuItem>
                              {canCreateOrEdit && (
                                <DropdownMenuItem
                                  onClick={() => handleEdit(pwd)}
                                  className="cursor-pointer"
                                >
                                  <Edit className="w-4 h-4 mr-2" /> Editar
                                </DropdownMenuItem>
                              )}
                              {canDelete && (
                                <DropdownMenuItem
                                  onClick={() => setPwdToDelete(pwd.id)}
                                  className="cursor-pointer text-destructive focus:bg-destructive/10"
                                >
                                  <Trash className="w-4 h-4 mr-2" /> Excluir
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>

              <DataTablePagination
                currentPage={currentPage}
                totalPages={totalPages}
                pageSize={pageSize}
                totalItems={totalItems}
                onPageChange={setCurrentPage}
                onPageSizeChange={setPageSize}
                itemLabel="credenciais"
              />
            </CardContent>
          </Card>
        </>
      )}

      {/* Modal Criar / Editar Credencial */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <form onSubmit={handleSubmit} autoComplete="off">
            <DialogHeader>
              <DialogTitle>{editingPwd ? "Editar Credencial" : "Nova Credencial"}</DialogTitle>
              <DialogDescription className="sr-only">
                Cadastro e edição de credenciais no cofre selecionado.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4 px-1 max-h-[60vh] overflow-y-auto">
              <div className="grid gap-2">
                <Label htmlFor="title">
                  Título / Sistema <span className="text-destructive ml-0.5">*</span>
                </Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                />
              </div>
              <div className="grid gap-2">
                <div className="flex justify-between items-center">
                  <Label htmlFor="category">
                    Categoria <span className="text-destructive ml-0.5">*</span>
                  </Label>
                  {categories.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomCategoryMode(!customCategoryMode);
                        if (!customCategoryMode) {
                          setFormData({ ...formData, categoryId: "" });
                        } else {
                          setNewCategoryName("");
                        }
                      }}
                      className="text-xs text-primary hover:underline"
                    >
                      {customCategoryMode ? "Selecionar Existente" : "Criar Nova"}
                    </button>
                  )}
                </div>

                {customCategoryMode ? (
                  <Input
                    placeholder="Nome da nova categoria..."
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    required
                  />
                ) : (
                  <Select
                    value={formData.categoryId}
                    onValueChange={(val) => setFormData({ ...formData, categoryId: val })}
                    required
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione a categoria" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
              <div className="grid gap-2">
                <Label htmlFor="username">Usuário / Login</Label>
                <Input
                  id="username"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="password">
                  Senha <span className="text-destructive ml-0.5">*</span>
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showModalPassword ? "text" : "password"}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    required
                    autoComplete="new-password"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                    onClick={() => setShowModalPassword(!showModalPassword)}
                  >
                    {showModalPassword ? (
                      <EyeOff className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <Eye className="h-4 w-4 text-muted-foreground" />
                    )}
                  </Button>
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="url">URL / Link</Label>
                <Input
                  id="url"
                  type="url"
                  value={formData.url}
                  onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="notes">Anotações</Label>
                <Textarea
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  rows={3}
                />
              </div>
            </div>
            <DialogFooter className="gap-3 pt-4 border-t mt-2 flex flex-row justify-end">
              <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!pwdToDelete}
        onOpenChange={(open) => !open && setPwdToDelete(null)}
        title="Excluir Credencial"
        description="Tem certeza que deseja excluir esta credencial?"
        onConfirm={() => {
          if (pwdToDelete) {
            deleteMutation.mutate(pwdToDelete);
            setPwdToDelete(null);
          }
        }}
      />

      {selectedPassword && (
        <DetailsModal
          isOpen={detailsModalOpen}
          onClose={() => setDetailsModalOpen(false)}
          title={selectedPassword.title}
          description={selectedPassword.category?.name}
          details={[
            { label: "Cofre", value: selectedPassword.vault?.name || activeVault?.name || "-" },
            { label: "Usuário/Email", value: selectedPassword.username || "Nenhum" },
            {
              label: "Senha",
              value: (
                <div className="flex items-center gap-2">
                  <span>
                    {showPasswords[selectedPassword.id] ? selectedPassword.password : "••••••••"}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={() => togglePasswordVisibility(selectedPassword.id)}
                  >
                    {showPasswords[selectedPassword.id] ? (
                      <EyeOff className="w-3 h-3" />
                    ) : (
                      <Eye className="w-3 h-3" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={() =>
                      handleCopy(
                        selectedPassword.password,
                        `details-${selectedPassword.id}`,
                        "Senha copiada para a área de transferência!"
                      )
                    }
                    title="Copiar senha"
                  >
                    {copiedId === `details-${selectedPassword.id}` ? (
                      <Check className="w-3 h-3 text-emerald-500" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                  </Button>
                </div>
              ),
            },
            {
              label: "URL/Sistema",
              value: selectedPassword.url ? (
                <a
                  href={
                    selectedPassword.url.startsWith("http://") ||
                    selectedPassword.url.startsWith("https://")
                      ? selectedPassword.url
                      : `https://${selectedPassword.url}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline inline-flex items-center gap-1"
                >
                  {selectedPassword.url}
                  <ExternalLink className="w-3 h-3 inline" />
                </a>
              ) : (
                "Nenhuma"
              ),
            },
            { label: "Anotações", value: selectedPassword.notes || "Sem anotações" },
          ]}
        />
      )}

      <VaultModal
        open={vaultModalOpen}
        onOpenChange={setVaultModalOpen}
        vaultToEdit={vaultToEdit}
        isSystemAdmin={isSystemAdmin}
        userDepartment={department}
        onSuccess={(createdOrUpdated) => {
          if (!vaultToEdit && createdOrUpdated?.id) {
            setActiveVaultId(createdOrUpdated.id);
            setCategoryFilter("ALL");
          }
        }}
      />

      <VaultMembersModal
        open={membersModalOpen}
        onOpenChange={setMembersModalOpen}
        vault={activeVault}
        currentUserId={user?.id}
      />

      <VaultCategoriesModal
        open={categoriesModalOpen}
        onOpenChange={setCategoriesModalOpen}
        vault={activeVault}
        canManageDelete={isManager}
      />
    </div>
  );
}
