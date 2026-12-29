import React, { useEffect, useMemo, useState, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { atomicCache } from '@/lib/cacheUtils';
import { Package, ArrowUpDown, ChevronDown, ChevronUp, MoreHorizontal, Plus, Search, Edit, Trash, Tags, Filter, Download, RotateCcw, FileText } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import { usePermissions } from "@/hooks/usePermissions";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import { ItemDetailsModal } from "@/components/inventory/ItemDetailsModal";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import AnimatedTabs from "@/components/ui/animated-tabs";
import { useAuth } from "@/store/useAuth";
import type { FilterOptions } from "@/components/reports/ExportReportModal";
import { DataTablePagination, usePagination } from "@/components/common/DataTablePagination";
import { FilePreviewModal } from "@/components/common/FilePreviewModal";
import { CategorySidebar, type CategorySidebarItem } from "@/components/common/CategorySidebar";
import { RouteLoader } from "@/components/common/RouteLoader";
import { lazyNamed } from "@/lib/lazyNamed";

const QuickAddModal = lazyNamed(() => import("@/components/inventory/QuickAddModal"), "QuickAddModal");
const BatchAddModal = lazyNamed(() => import("@/components/inventory/BatchAddModal"), "BatchAddModal");
const AllocationsTable = lazyNamed(() => import("@/components/inventory/AllocationsTable"), "AllocationsTable");
const TermsTab = lazyNamed(() => import("@/components/inventory/TermsTab"), "TermsTab");
const ExportReportModal = lazyNamed(() => import("@/components/reports/ExportReportModal"), "ExportReportModal");

export function Inventory() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<'inventory' | 'allocations' | 'terms'>('inventory');
  const [previewFile, setPreviewFile] = useState<{
    url: string;
    fileName: string;
    title: string;
    isBlob?: boolean;
  } | null>(null);
  const queryClient = useQueryClient();

  const { data: items = [], isLoading, refetch: fetchItems } = useQuery<any[]>({
    queryKey: ['inventoryItems'],
    queryFn: async () => {
      const res = await api.get('/inventory/items');
      return res.data;
    },
  });

  const { data: categories = [], refetch: fetchCategories } = useQuery<any[]>({
    queryKey: ['inventoryCategories'],
    queryFn: async () => {
      const res = await api.get('/inventory/categories');
      return res.data;
    },
  });

  const { data: branches = [] } = useQuery<any[]>({
    queryKey: ['branches'],
    queryFn: async () => {
      const res = await api.get('/branches');
      return res.data;
    },
  });

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [availableFilter, setAvailableFilter] = useState("ALL");
  const [inUseFilter, setInUseFilter] = useState("ALL");
  const [defectiveFilter, setDefectiveFilter] = useState("ALL");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const { canCreate, canEdit, canDelete } = usePermissions("inventory");
  const { canView: canViewTerms } = usePermissions("terms");
  const { canView: canViewCat, canCreate: canCreateCat, canEdit: canEditCat, canDelete: canDeleteCat } = usePermissions("inventory_integration");

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'terms' && canViewTerms) {
      setActiveTab('terms');
      const next = new URLSearchParams(searchParams);
      next.delete('tab');
      setSearchParams(next, { replace: true });
    } else if (tabParam === 'allocations') {
      setActiveTab('allocations');
      const next = new URLSearchParams(searchParams);
      next.delete('tab');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams, canViewTerms]);
  
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [quickAddItem, setQuickAddItem] = useState<any | null>(null);
  const [quickAddType, setQuickAddType] = useState<'IN' | 'OUT'>('IN');
  const [isBatchAddOpen, setIsBatchAddOpen] = useState(false);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedItemDetails, setSelectedItemDetails] = useState<any>(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const { user } = useAuth();
  
  const [formData, setFormData] = useState({
    id: "",
    name: "",
    description: "",
    qtyAvailable: 0,
    qtyInUse: 0,
    qtyDefective: 0,
    categoryId: ""
  });
  
  const [categoryName, setCategoryName] = useState("");
  const [editingCategoryId, setEditingCategoryId] = useState("");
  const [customCategoryMode, setCustomCategoryMode] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [categoryToDelete, setCategoryToDelete] = useState<string | null>(null);
  const [selectedDescription, setSelectedDescription] = useState<{ name: string; description: string } | null>(null);

  const saveItemAction = useAsyncAction(async () => {
    if (!formData.name || (!customCategoryMode && !formData.categoryId) || (customCategoryMode && !newCategoryName.trim())) {
      toast.error("Nome e Categoria são obrigatórios!");
      return;
    }

    if (formData.qtyAvailable < 0 || formData.qtyDefective < 0 || formData.qtyInUse < 0) {
      toast.error("Quantidades não podem ser negativas!");
      return;
    }
    
    let finalCategoryId = formData.categoryId;

    if (customCategoryMode && newCategoryName.trim()) {
      try {
        const res = await api.post('/inventory/categories', { name: newCategoryName.trim() });
        finalCategoryId = res.data.id;
        atomicCache.addItem(queryClient, ['inventoryCategories'], res.data);
      } catch (err) {
        toast.error("Erro ao criar a nova categoria.");
        return;
      }
    }

    const payload = { ...formData, categoryId: finalCategoryId };

    try {
      if (formData.id) {
        const res = await api.put(`/inventory/items/${formData.id}`, payload);
        atomicCache.updateItem(queryClient, ['inventoryItems'], res.data);
      } else {
        const res = await api.post('/inventory/items', payload);
        atomicCache.addItem(queryClient, ['inventoryItems'], res.data);
      }
      toast.success(formData.id ? "Item atualizado!" : "Item criado!");
      setIsItemModalOpen(false);
    } catch (e) {
      toast.error("Erro ao salvar item.");
    }
  });

  const handleSaveItem = () => saveItemAction.execute();

  const handleDeleteItem = async () => {
    if (!itemToDelete) return;
    try {
      await api.delete(`/inventory/items/${itemToDelete}`);
      atomicCache.removeItem(queryClient, ['inventoryItems'], itemToDelete);
      toast.success("Excluído com sucesso!");
    } catch (e) {
      toast.error("Erro ao excluir item.");
      throw e;
    }
  };

  const saveCategoryAction = useAsyncAction(async () => {
    if (!categoryName) return toast.error("Nome da categoria é obrigatório");
    
    try {
      if (editingCategoryId) {
        const res = await api.put(`/inventory/categories/${editingCategoryId}`, { name: categoryName });
        atomicCache.updateItem(queryClient, ['inventoryCategories'], res.data);
      } else {
        const res = await api.post('/inventory/categories', { name: categoryName });
        atomicCache.addItem(queryClient, ['inventoryCategories'], res.data);
      }
      toast.success(editingCategoryId ? "Categoria atualizada!" : "Categoria criada!");
      setCategoryName("");
      setEditingCategoryId("");
    } catch (e) {
      toast.error("Erro ao salvar categoria.");
    }
  });

  const handleSaveCategory = () => saveCategoryAction.execute();

  const handleDeleteCategory = async () => {
    if (!categoryToDelete) return;
    try {
      await api.delete(`/inventory/categories/${categoryToDelete}`);
      atomicCache.removeItem(queryClient, ['inventoryCategories'], categoryToDelete);
      toast.success("Excluída com sucesso!");
    } catch (e) {
      toast.error("Erro ao excluir categoria.");
      throw e;
    }
  };

  const openItemModal = (item?: any) => {
    if (item) {
      setFormData(item);
    } else {
      setFormData({
        id: "",
        name: "",
        description: "",
        qtyAvailable: 0,
        qtyInUse: 0,
        qtyDefective: 0,
        categoryId: ""
      });
    }
    setIsItemModalOpen(true);
  };

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const SortIcon = ({ columnKey }: { columnKey: string }) => {
    if (sortConfig?.key === columnKey) {
      return sortConfig.direction === 'asc' ? <ChevronUp className="w-4 h-4 ml-1 inline-block" /> : <ChevronDown className="w-4 h-4 ml-1 inline-block" />;
    }
    return <ArrowUpDown className="w-4 h-4 ml-1 inline-block text-muted-foreground opacity-50" />;
  };

  const filteredItems = items.filter(i => {
    const matchesSearch = i.name.toLowerCase().includes(search.toLowerCase()) || 
                          (i.category?.name || "").toLowerCase().includes(search.toLowerCase());
    const matchesCategory = categoryFilter === "ALL" || i.categoryId === categoryFilter;
    const matchesAvailable = availableFilter === "ALL" || (availableFilter === "HAS" ? i.qtyAvailable > 0 : i.qtyAvailable === 0);
    const matchesInUse = inUseFilter === "ALL" || (inUseFilter === "HAS" ? i.qtyInUse > 0 : i.qtyInUse === 0);
    const matchesDefective = defectiveFilter === "ALL" || (defectiveFilter === "HAS" ? i.qtyDefective > 0 : i.qtyDefective === 0);

    return matchesSearch && matchesCategory && matchesAvailable && matchesInUse && matchesDefective;
  });

  const sortedItems = [...filteredItems].sort((a, b) => {
    if (!sortConfig) return 0;
    const { key, direction } = sortConfig;
    if (a[key] < b[key]) return direction === 'asc' ? -1 : 1;
    if (a[key] > b[key]) return direction === 'asc' ? 1 : -1;
    return 0;
  });

  const showCategorySidebar = categories.length >= 2;

  const categorySidebarItems = useMemo<CategorySidebarItem[]>(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      if (item.categoryId) {
        counts.set(item.categoryId, (counts.get(item.categoryId) || 0) + 1);
      }
    }
    return [
      { id: 'ALL', label: 'Todas', count: items.length },
      ...categories.map((c) => ({
        id: c.id,
        label: c.name,
        count: counts.get(c.id) || 0,
      })),
    ];
  }, [items, categories]);

  const {
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems,
  } = usePagination(sortedItems, 10);

  const handleExportInventory = async (format: "pdf" | "excel", filters: FilterOptions) => {
    let targetItems = [...items];

    if (filters.search) {
      const term = filters.search.toLowerCase();
      targetItems = targetItems.filter(i =>
        i.name.toLowerCase().includes(term) || (i.category?.name || "").toLowerCase().includes(term)
      );
    }
    if (filters.typeOrCategory && filters.typeOrCategory !== "ALL") {
      targetItems = targetItems.filter(i => i.categoryId === filters.typeOrCategory);
    }
    if (filters.status && filters.status !== "ALL") {
      if (filters.status === "AVAILABLE") targetItems = targetItems.filter(i => (i.qtyAvailable || 0) > 0);
      else if (filters.status === "DEFECTIVE") targetItems = targetItems.filter(i => (i.qtyDefective || 0) > 0);
      else if (filters.status === "IN_USE") targetItems = targetItems.filter(i => (i.qtyInUse || 0) > 0);
      else if (filters.status === "EMPTY") targetItems = targetItems.filter(i => ((i.qtyAvailable || 0) + (i.qtyDefective || 0) + (i.qtyInUse || 0)) === 0);
    }

    let allocationsData: any[] = [];
    if (filters.includeCustody) {
      try {
        const res = await api.get('/inventory/allocations', {
          params: {
            status: 'IN_USE',
            branchId: filters.branchId && filters.branchId !== "ALL" ? filters.branchId : undefined
          }
        });
        allocationsData = res.data;
        if (filters.branchId && filters.branchId !== "ALL") {
          allocationsData = allocationsData.filter((a: any) => a.branchId === filters.branchId);
        }
      } catch (err) {
        console.warn("Erro ao buscar alocações para relatório:", err);
      }
    }

    const summaryParts: string[] = [];
    if (filters.typeOrCategory && filters.typeOrCategory !== "ALL") {
      const cat = categories.find(c => c.id === filters.typeOrCategory);
      summaryParts.push(`Categoria: ${cat?.name || "Específica"}`);
    } else {
      summaryParts.push("Categorias: Todas");
    }
    if (filters.branchId && filters.branchId !== "ALL") {
      const br = branches.find((b: any) => b.id === filters.branchId);
      summaryParts.push(`Filial: ${br?.name || "Específica"}`);
    } else {
      summaryParts.push("Filiais: Todas");
    }
    if (filters.status && filters.status !== "ALL") {
      const statusMap: Record<string, string> = {
        AVAILABLE: "Com Disponibilidade",
        DEFECTIVE: "Com Avaria",
        IN_USE: "Com Itens em Uso",
        EMPTY: "Estoque Zerado",
      };
      summaryParts.push(`Situação: ${statusMap[filters.status] || filters.status}`);
    }
    if (filters.search) {
      summaryParts.push(`Termo: "${filters.search}"`);
    }

    const { exportInventoryReport } = await import("@/services/reportService");
    const result = await exportInventoryReport({
      items: targetItems,
      allocations: allocationsData,
      includeCustody: filters.includeCustody,
      filtersSummary: summaryParts.join(" | "),
      currentUser: user,
      format,
      preview: format === "pdf",
    });

    if (format === "pdf" && result) {
      setPreviewFile({
        url: result.blobUrl,
        fileName: result.filename,
        title: "Relatório de Inventário Geral",
        isBlob: true,
      });
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 max-w-[1400px] mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
            <Package className="w-8 h-8 text-primary" />
            Inventário
          </h1>
        </div>
        <div className="flex flex-col sm:flex-row sm:flex-wrap w-full sm:w-auto items-stretch sm:items-center gap-2">
          {canCreate && (
            <>
              <Button variant="outline" className="w-full sm:w-auto" onClick={() => setIsBatchAddOpen(true)}>
                <Package className="w-4 h-4 mr-2 text-primary" />
                Lote
              </Button>
              <Button variant="outline" className="w-full sm:w-auto" onClick={() => {
                setQuickAddItem(null);
                setQuickAddType('IN');
                setIsQuickAddOpen(true);
              }}>
                <ArrowUpDown className="w-4 h-4 mr-2 text-emerald-600 dark:text-emerald-400" />
                Rápido
              </Button>
            </>
          )}
          {canCreate && (
            <Button className="w-full sm:w-auto shrink-0" onClick={() => openItemModal()}>
              <Plus className="w-4 h-4 mr-2" />
              Novo Item
            </Button>
          )}
        </div>
      </div>

      {/* Abas de Navegação: Estoque Geral vs Saídas & Custódia vs Termos de Posse */}
      <Tabs value={activeTab} onValueChange={(v: any) => setActiveTab(v)} className="w-full space-y-4">
        <div className="mb-6 overflow-x-hidden">
          <AnimatedTabs
            tabs={[
              { id: 'inventory', label: 'Estoque Geral', icon: <Package className="w-4 h-4" /> },
              { id: 'allocations', label: 'Saídas & Em Uso', icon: <RotateCcw className="w-4 h-4" /> },
              ...(canViewTerms
                ? [{ id: 'terms', label: 'Termos de Posse', icon: <FileText className="w-4 h-4" /> }]
                : []),
            ]}
            activeTab={activeTab}
            onChange={(v) => setActiveTab(v as any)}
            variant="underline"
            layoutId="inventory-nav-tabs"
          />
        </div>

        <TabsContent value="inventory" className="space-y-4 m-0">
          <div className={showCategorySidebar ? "flex flex-col lg:flex-row items-start gap-4" : "space-y-4"}>
            {showCategorySidebar && (
              <CategorySidebar
                title="Categorias"
                items={categorySidebarItems}
                activeId={categoryFilter}
                onSelect={setCategoryFilter}
                ariaLabel="Categorias do estoque"
              />
            )}

            <div className="flex-1 min-w-0 w-full space-y-4">
          {/* Filtros */}
          <div className="flex flex-col gap-3 bg-card p-3 rounded-lg border">
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nome ou categoria..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 w-full h-9 text-xs"
            />
          </div>
          <Button 
            variant="outline" 
            size="icon" 
            className="h-9 w-9 shrink-0"
            onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
            title="Filtros avançados"
          >
            <Filter className="w-3.5 h-3.5" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-9 text-xs flex items-center gap-2 shrink-0"
            onClick={() => setIsExportModalOpen(true)}
          >
            <Download className="w-3.5 h-3.5 text-primary" />
            <span>Exportar</span>
          </Button>
        </div>

        {showAdvancedFilters && (
          <div className="flex flex-wrap items-center gap-3 animate-in slide-in-from-top-2 pt-1">
            {!showCategorySidebar && (
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="flex-1 min-w-[150px] h-9 text-xs">
                  <SelectValue placeholder="Categoria" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todas as Categorias</SelectItem>
                  {categories.map(c => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Select value={availableFilter} onValueChange={setAvailableFilter}>
              <SelectTrigger className="flex-1 min-w-[120px] h-9 text-xs">
                <SelectValue placeholder="Disponível" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Disponível: Todos</SelectItem>
                <SelectItem value="HAS">Com Estoque</SelectItem>
                <SelectItem value="NONE">Sem Estoque</SelectItem>
              </SelectContent>
            </Select>
            <Select value={inUseFilter} onValueChange={setInUseFilter}>
              <SelectTrigger className="flex-1 min-w-[120px] h-9 text-xs">
                <SelectValue placeholder="Em Uso" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Em Uso: Todos</SelectItem>
                <SelectItem value="HAS">Sendo Usados</SelectItem>
                <SelectItem value="NONE">Nenhum em Uso</SelectItem>
              </SelectContent>
            </Select>
            <Select value={defectiveFilter} onValueChange={setDefectiveFilter}>
              <SelectTrigger className="flex-1 min-w-[140px] h-9 text-xs">
                <SelectValue placeholder="Disp. c/ Avaria" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Disp. c/ Avaria: Todos</SelectItem>
                <SelectItem value="HAS">Com Avaria em Estoque</SelectItem>
                <SelectItem value="NONE">Sem Avaria em Estoque</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead>
                <TableHead className="hidden sm:table-cell">Categoria</TableHead>
                <TableHead className="text-center cursor-pointer hover:bg-muted/50 transition-colors select-none" onClick={() => handleSort('qtyTotal')}>
                  Total <SortIcon columnKey="qtyTotal" />
                </TableHead>
                <TableHead className="text-center cursor-pointer hover:bg-muted/50 transition-colors select-none" onClick={() => handleSort('qtyAvailable')}>
                  Disponível <SortIcon columnKey="qtyAvailable" />
                </TableHead>
                <TableHead className="text-center cursor-pointer hover:bg-muted/50 transition-colors select-none hidden md:table-cell" onClick={() => handleSort('qtyDefective')}>
                  Disp. c/ Avaria <SortIcon columnKey="qtyDefective" />
                </TableHead>
                <TableHead className="text-center cursor-pointer hover:bg-muted/50 transition-colors select-none hidden sm:table-cell" onClick={() => handleSort('qtyInUse')}>
                  Em Uso <SortIcon columnKey="qtyInUse" />
                </TableHead>
                <TableHead className="w-1/4 hidden lg:table-cell">Descrição</TableHead>
                {(canEdit || canDelete) && <TableHead className="text-right">Ações</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedItems.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    Nenhum item encontrado.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedItems.map((item) => (
                  <TableRow 
                    key={item.id} 
                    onClick={(e) => {
                      const target = e.target as HTMLElement;
                      if (target.closest('button, a, input, [role="menuitem"], .no-row-click')) return;
                      setSelectedItemDetails(item);
                      setDetailsModalOpen(true);
                    }}
                    className="cursor-pointer hover:bg-muted/50 transition-colors"
                  >
                    <TableCell className="font-medium">{item.name}</TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium border bg-transparent">
                        {item.category?.name || "Sem Categoria"}
                      </span>
                    </TableCell>
                    <TableCell className="text-center font-bold">{item.qtyTotal}</TableCell>
                    <TableCell className="text-center text-green-600 font-semibold">{item.qtyAvailable}</TableCell>
                    <TableCell className="text-center text-amber-600 font-semibold hidden md:table-cell">{item.qtyDefective}</TableCell>
                    <TableCell className="text-center text-blue-600 font-semibold hidden sm:table-cell">{item.qtyInUse}</TableCell>
                    <TableCell className="hidden lg:table-cell">
                      <div className="max-w-[200px] truncate text-muted-foreground">{item.description || "-"}</div>
                    </TableCell>
                    {(canEdit || canDelete) && (
                      <TableCell className="text-right no-row-click" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {canEdit && (
                              <DropdownMenuItem onClick={(e) => { e.stopPropagation(); openItemModal(item); }} className="cursor-pointer">
                                <Edit className="w-4 h-4 mr-2" /> Editar
                              </DropdownMenuItem>
                            )}
                            {canDelete && (
                              <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setItemToDelete(item.id); }} className="cursor-pointer text-destructive focus:bg-destructive/10">
                                <Trash className="w-4 h-4 mr-2" /> Excluir
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    )}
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
            itemLabel="itens"
          />
        </CardContent>
      </Card>
            </div>
          </div>
      </TabsContent>

      <TabsContent value="allocations" className="space-y-4 m-0">
        <Suspense fallback={<RouteLoader compact />}>
          <AllocationsTable />
        </Suspense>
      </TabsContent>

      {canViewTerms && (
        <TabsContent value="terms" className="space-y-4 m-0">
          <Suspense fallback={<RouteLoader compact />}>
            <TermsTab branches={branches} categories={categories} />
          </Suspense>
        </TabsContent>
      )}
    </Tabs>

      {/* Modal Item */}
      <Dialog
        open={isItemModalOpen}
        onOpenChange={(open) => {
          if (saveItemAction.isLoading && !open) return;
          setIsItemModalOpen(open);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{formData.id ? "Editar Item" : "Novo Item de Inventário"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Nome <span className="text-destructive ml-0.5">*</span></Label>
              <Input value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="Ex: Notebook Dell" />
            </div>
            
            <div className="grid gap-2">
              <div className="flex justify-between items-center">
                <Label>Categoria <span className="text-destructive ml-0.5">*</span></Label>
                <button
                  type="button"
                  onClick={() => {
                    setCustomCategoryMode(!customCategoryMode);
                    if (!customCategoryMode) {
                      setFormData({...formData, categoryId: ''});
                    } else {
                      setNewCategoryName('');
                    }
                  }}
                  className="text-xs text-primary hover:underline"
                >
                  {customCategoryMode ? "Selecionar Existente" : "Criar Nova"}
                </button>
              </div>
              {customCategoryMode ? (
                <Input 
                  placeholder="Nome da nova categoria..." 
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  required
                />
              ) : (
                <Select value={formData.categoryId} onValueChange={v => setFormData({...formData, categoryId: v})}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className={cn("grid gap-4", formData.id ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-2")}>
              <div className="grid gap-2">
                <Label>Disponível</Label>
                <Input mask="numeric" value={formData.qtyAvailable} onChange={e => setFormData({...formData, qtyAvailable: parseInt(e.target.value) || 0})} />
              </div>
              <div className="grid gap-2">
                <Label>Disp. c/ Avaria</Label>
                <Input mask="numeric" value={formData.qtyDefective} onChange={e => setFormData({...formData, qtyDefective: parseInt(e.target.value) || 0})} />
              </div>
              {formData.id && (
                <div className="grid gap-2">
                  <Label>Em Uso</Label>
                  <Input mask="numeric" disabled value={formData.qtyInUse} className="bg-muted text-muted-foreground cursor-not-allowed" title="A quantidade em uso é gerenciada pelas saídas e devoluções." />
                </div>
              )}
            </div>

            <div className="grid gap-2 col-span-full">
              <Label>Descrição</Label>
              <Textarea value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} placeholder="Detalhes do item..." />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsItemModalOpen(false)}
              disabled={saveItemAction.isLoading}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleSaveItem}
              loading={saveItemAction.isLoading}
              loadingText="Salvando..."
            >
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Categorias */}
      <Dialog
        open={isCategoryModalOpen}
        onOpenChange={(open) => {
          if (saveCategoryAction.isLoading && !open) return;
          setIsCategoryModalOpen(open);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Gerenciar Categorias de Inventário</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex gap-2">
              {canCreateCat && (
                <>
                  <Input 
                    placeholder="Nome da Categoria" 
                    value={categoryName} 
                    onChange={e => setCategoryName(e.target.value)} 
                    disabled={saveCategoryAction.isLoading}
                  />
                  <Button
                    onClick={handleSaveCategory}
                    loading={saveCategoryAction.isLoading}
                    loadingText={editingCategoryId ? "Atualizando..." : "Adicionando..."}
                  >
                    {editingCategoryId ? "Atualizar" : "Adicionar"}
                  </Button>
                  {editingCategoryId && (
                    <Button
                      variant="ghost"
                      onClick={() => { setEditingCategoryId(""); setCategoryName(""); }}
                      disabled={saveCategoryAction.isLoading}
                    >
                      Cancelar
                    </Button>
                  )}
                </>
              )}
            </div>
            
            <div className="border rounded-md max-h-64 overflow-y-auto">
              <Table>
                <TableBody>
                  {categories.map(c => (
                    <TableRow key={c.id}>
                      <TableCell>{c.name}</TableCell>
                      {(canEditCat || canDeleteCat) && (
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <MoreHorizontal className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {canEditCat && (
                                <DropdownMenuItem onClick={() => { setEditingCategoryId(c.id); setCategoryName(c.name); }} className="cursor-pointer">
                                  <Edit className="w-4 h-4 mr-2" /> Editar
                                </DropdownMenuItem>
                              )}
                              {canDeleteCat && (
                                <DropdownMenuItem onClick={() => setCategoryToDelete(c.id)} className="cursor-pointer text-destructive focus:bg-destructive/10">
                                  <Trash className="w-4 h-4 mr-2" /> Excluir
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirmação de Exclusão de Item */}
      <ConfirmDialog
        open={!!itemToDelete}
        onOpenChange={(open) => !open && setItemToDelete(null)}
        title="Excluir Item de Inventário"
        description="Tem certeza que deseja excluir este item do inventário? Todas as quantidades associadas serão removidas."
        loadingText="Excluindo..."
        onConfirm={handleDeleteItem}
      />

      {/* Confirmação de Exclusão de Categoria */}
      <ConfirmDialog
        open={!!categoryToDelete}
        onOpenChange={(open) => !open && setCategoryToDelete(null)}
        title="Excluir Categoria"
        description="Tem certeza? Itens pertencentes a esta categoria ficarão sem categoria (null)."
        loadingText="Excluindo..."
        onConfirm={handleDeleteCategory}
        variant="destructive"
      />

      <Suspense fallback={null}>
        {isQuickAddOpen && (
          <QuickAddModal 
            isOpen={isQuickAddOpen} 
            onClose={() => {
              setIsQuickAddOpen(false);
              setQuickAddItem(null);
              setQuickAddType('IN');
            }} 
            onSuccess={() => fetchItems()}
            defaultType={quickAddType}
            initialItem={quickAddItem}
            onPreviewTerm={(previewData) => setPreviewFile(previewData)}
          />
        )}
        
        {isBatchAddOpen && (
          <BatchAddModal 
            isOpen={isBatchAddOpen} 
            onClose={() => setIsBatchAddOpen(false)} 
            onSuccess={() => fetchItems()}
          />
        )}
      </Suspense>

      {selectedItemDetails && (
        <ItemDetailsModal
          isOpen={detailsModalOpen}
          onClose={() => setDetailsModalOpen(false)}
          item={selectedItemDetails}
          onAllocateMore={(item) => {
            setDetailsModalOpen(false);
            setQuickAddItem(item);
            setQuickAddType('OUT');
            setIsQuickAddOpen(true);
          }}
        />
      )}

      <Suspense fallback={null}>
        {isExportModalOpen && (
          <ExportReportModal
            isOpen={isExportModalOpen}
            onClose={() => setIsExportModalOpen(false)}
            module="inventory"
            title="Exportar Relatório de Inventário"
            branches={branches}
            categories={categories}
            initialFilters={{
              typeOrCategory: categoryFilter,
              search: search,
              includeCustody: true,
            }}
            filteredCount={filteredItems.length}
            onExport={handleExportInventory}
          />
        )}
      </Suspense>

      <FilePreviewModal
        isOpen={!!previewFile}
        onClose={() => setPreviewFile(null)}
        url={previewFile?.url || null}
        fileName={previewFile?.fileName}
        title={previewFile?.title}
        isBlobCreated={previewFile?.isBlob}
      />
    </div>
  );
}
