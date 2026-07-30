import re

with open('src/pages/Inventory.tsx', 'r') as f:
    content = f.read()

# Add imports
if 'ArrowUpDown' not in content:
    content = content.replace('import { Package,', 'import { Package, ArrowUpDown, ChevronDown, ChevronUp,')

# Add state variables
state_vars = """  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [availableFilter, setAvailableFilter] = useState("ALL");
  const [inUseFilter, setInUseFilter] = useState("ALL");
  const [defectiveFilter, setDefectiveFilter] = useState("ALL");
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);"""
content = re.sub(r'  const \[search, setSearch\] = useState\(""\);', state_vars, content)

# Update filtering logic
filter_logic = """  const handleSort = (key: string) => {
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
  });"""
  
content = re.sub(r'  const filteredItems = items\.filter.*?\);\s*', filter_logic + '\n\n', content, flags=re.DOTALL)

# Replace the CardHeader and search input with the filter section + naked Card
new_ui = """      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-3 bg-card shadow-sm p-3 rounded-lg border">
        <Input
          placeholder="Buscar por nome ou categoria..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-[2] min-w-[250px] h-9 text-xs"
        />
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
          <SelectTrigger className="flex-1 min-w-[120px] h-9 text-xs">
            <SelectValue placeholder="Avaria" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Avaria: Todos</SelectItem>
            <SelectItem value="HAS">Com Defeito</SelectItem>
            <SelectItem value="NONE">Sem Defeito</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead className="text-center cursor-pointer hover:bg-muted/50 transition-colors select-none" onClick={() => handleSort('qtyTotal')}>
                  Total <SortIcon columnKey="qtyTotal" />
                </TableHead>
                <TableHead className="text-center cursor-pointer hover:bg-muted/50 transition-colors select-none" onClick={() => handleSort('qtyAvailable')}>
                  Disponível <SortIcon columnKey="qtyAvailable" />
                </TableHead>
                <TableHead className="text-center cursor-pointer hover:bg-muted/50 transition-colors select-none" onClick={() => handleSort('qtyInUse')}>
                  Em Uso <SortIcon columnKey="qtyInUse" />
                </TableHead>
                <TableHead className="text-center cursor-pointer hover:bg-muted/50 transition-colors select-none" onClick={() => handleSort('qtyDefective')}>
                  Avaria <SortIcon columnKey="qtyDefective" />
                </TableHead>
                <TableHead className="w-1/4">Descrição</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedItems.length === 0 ? ("""

content = re.sub(r'      <Card>\s*<CardHeader className="pb-4">.*?<TableHeader>\s*<TableRow>\s*<TableHead>Item.*?<TableBody>\s*\{filteredItems\.length === 0 \? \(', new_ui, content, flags=re.DOTALL)

# Replace filteredItems with sortedItems in the map block
content = content.replace(') : (\n                filteredItems.map((item) => (', ') : (\n                sortedItems.map((item) => (')

with open('src/pages/Inventory.tsx', 'w') as f:
    f.write(content)
