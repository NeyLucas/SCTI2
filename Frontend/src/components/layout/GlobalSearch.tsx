import { useState, useEffect, useRef } from "react";
import { Search, Loader2, FileText, FileCheck, CheckSquare, Bell, User, Key, Wifi, Smartphone, LayoutTemplate } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useNavigate } from "react-router-dom";
import { useAllPermissions } from "@/hooks/usePermissions";
import { useUnsavedChanges } from "@/contexts/UnsavedChangesContext";
import { SETTINGS_RESOURCES } from "@/lib/rbac";

interface SearchResult {
  id: string;
  type: string;
  path: string;
  title: string;
  snippet?: string;
  link: string;
}

const STATIC_ROUTES = [
  { id: 'menu-dash', type: 'page', path: 'Menu Principal', title: 'Dashboard', link: '/', resource: 'dashboard', keywords: ['inicio', 'home', 'painel', 'estatisticas', 'dashboard'] },
  { id: 'menu-avisos', type: 'page', path: 'Comunicação', title: 'Avisos', link: '/avisos', resource: 'notices', keywords: ['avisos', 'noticias', 'comunicados', 'informes'] },
  { id: 'menu-recados', type: 'page', path: 'Comunicação', title: 'Recados', link: '/recados', resource: 'messages', keywords: ['recados', 'mensagens', 'mural', 'bilhetes'] },
  { id: 'menu-tarefas', type: 'page', path: 'Menu Principal', title: 'Tarefas e Chamados', link: '/tarefas', resource: 'tasks', keywords: ['tarefas', 'chamados', 'tickets', 'suporte', 'atendimento', 'kanban'] },
  { id: 'menu-contratos', type: 'page', path: 'Menu Principal', title: 'Contratos', link: '/contratos', resource: 'contracts', keywords: ['contratos', 'fornecedores', 'mensalidade', 'anual', 'vigencia'] },
  { id: 'menu-impressoes', type: 'page', path: 'Menu Principal', title: 'Impressões', link: '/impressoes', resource: 'printing', keywords: ['impressoes', 'impressoras', 'comandas', 'toner', 'paginas', 'custo', 'leitura'] },
  { id: 'menu-lembretes', type: 'page', path: 'Menu Principal', title: 'Lembretes', link: '/lembretes', resource: 'reminders', keywords: ['lembretes', 'agenda', 'anotacoes', 'post-it'] },
  { id: 'menu-wifi', type: 'page', path: 'Recursos', title: 'Wi-Fis', link: '/wifi', resource: 'wifis', keywords: ['wifi', 'wireless', 'internet', 'rede sem fio', 'roteador'] },
  { id: 'menu-senhas', type: 'page', path: 'Recursos', title: 'Senhas', link: '/senhas', resource: 'passwords', keywords: ['senhas', 'credenciais', 'logins', 'acessos'] },
  { id: 'menu-ips', type: 'page', path: 'Recursos', title: 'IPs', link: '/ips', resource: 'network', keywords: ['ips', 'enderecos ip', 'rede', 'mapeamento'] },
  { id: 'menu-rede', type: 'page', path: 'Recursos', title: 'Rede', link: '/rede', resource: 'network', keywords: ['rede', 'switches', 'roteadores', 'infraestrutura', 'ativos'] },
  { id: 'menu-inventario', type: 'page', path: 'Inventário', title: 'Inventário Geral', link: '/inventario', resource: 'inventory', keywords: ['inventario', 'equipamentos', 'patrimonio', 'maquinas', 'computadores', 'monitores', 'celulares', 'tablets', 'coletores', 'notebooks'] },
  { id: 'menu-termos', type: 'page', path: 'Inventário', title: 'Termos de Posse', link: '/termos', resource: 'terms', keywords: ['termos', 'posse', 'responsabilidade', 'termo assinado', 'comprovante', 'equipamentos'] },
  { id: 'menu-links', type: 'page', path: 'Biblioteca', title: 'Links Úteis', link: '/links', resource: 'links', keywords: ['links', 'atalhos', 'sistemas', 'sites'] },
  { id: 'menu-arquivos', type: 'page', path: 'Biblioteca', title: 'Arquivos', link: '/arquivos', resource: 'files', keywords: ['arquivos', 'documentos', 'pdfs', 'planilhas', 'compartilhados', 'pastas'] },
  { id: 'menu-ferramentas', type: 'page', path: 'Biblioteca', title: 'Ferramentas', link: '/ferramentas', resource: 'tools', keywords: ['ferramentas', 'utilitarios', 'scripts', 'programas', 'executaveis'] },
  { id: 'menu-conhecimento', type: 'page', path: 'Biblioteca', title: 'Base de Conhecimento', link: '/conhecimento', resource: 'knowledge', keywords: ['conhecimento', 'artigos', 'tutoriais', 'manuais', 'kb', 'faq', 'wiki', 'procedimentos'] },
  { id: 'menu-usuarios', type: 'page', path: 'Administração', title: 'Usuários', link: '/usuarios', resource: 'users', keywords: ['usuarios', 'funcionarios', 'contas', 'acessos', 'pessoas', 'equipe'] },
  { id: 'menu-config', type: 'page', path: 'Administração', title: 'Configurações', link: '/configuracoes', resources: SETTINGS_RESOURCES, keywords: ['configuracoes', 'ajustes', 'sistema', 'parametros', 'identidade visual', 'politicas', 'diagnostico'] },
  { id: 'menu-perfil', type: 'page', path: 'Conta', title: 'Meu Perfil', link: '/perfil', keywords: ['perfil', 'minha conta', 'avatar', 'minha senha', 'dados pessoais', 'preferencias'] },
];

export function GlobalSearch() {
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedTerm, setDebouncedTerm] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { checkPermission } = useAllPermissions();
  const { requestNavigation } = useUnsavedChanges();

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedTerm(searchTerm), 500);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [wrapperRef]);

  const { data: results = [], isFetching } = useQuery<SearchResult[]>({
    queryKey: ['globalSearch', debouncedTerm],
    queryFn: async () => {
      if (!debouncedTerm) return [];
      
      const term = debouncedTerm.toLowerCase();
      
      const staticResults = STATIC_ROUTES.filter(route => {
        if (route.resource && !checkPermission(route.resource, 'view')) return false;
        if (route.resources) {
          const hasAny = route.resources.some(res => checkPermission(res, 'view'));
          if (!hasAny) return false;
        }
        
        const titleMatch = route.title.toLowerCase().includes(term);
        const pathMatch = route.path.toLowerCase().includes(term);
        const keywordMatch = route.keywords.some(k => k.toLowerCase().includes(term));
        
        return titleMatch || pathMatch || keywordMatch;
      }).map(route => ({
        id: route.id,
        type: route.type,
        path: `Página do Sistema > ${route.path}`,
        title: route.title,
        snippet: `Navegar para a página: ${route.title}`,
        link: route.id === 'menu-termos' && checkPermission('inventory', 'view') ? '/inventario?tab=terms' : route.link
      }));

      const res = await api.get(`/search?q=${encodeURIComponent(debouncedTerm)}`);
      
      return [...staticResults, ...res.data];
    },
    enabled: debouncedTerm.length > 0,
    staleTime: 60000,
  });

  const getIconForType = (type: string) => {
    switch (type) {
      case 'knowledge': return <FileText className="w-4 h-4 text-sky-600 dark:text-sky-400" />;
      case 'task': return <CheckSquare className="w-4 h-4 text-primary" />;
      case 'notice': return <Bell className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
      case 'user': return <User className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
      case 'password': return <Key className="w-4 h-4 text-rose-600 dark:text-rose-400" />;
      case 'wifi': return <Wifi className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />;
      case 'mobile': return <Smartphone className="w-4 h-4 text-teal-600 dark:text-teal-400" />;
      case 'term': return <FileCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
      case 'page': return <LayoutTemplate className="w-4 h-4 text-primary" />;
      default: return <Search className="w-4 h-4 text-muted-foreground" />;
    }
  };

  const highlightText = (text: string, highlight: string) => {
    if (!text || !highlight) return text;
    const escaped = highlight.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
    return (
      <span>
        {parts.map((part, i) => 
          part.toLowerCase() === highlight.toLowerCase() ? (
            <strong key={i} className="text-foreground bg-primary/15 rounded px-0.5">{part}</strong>
          ) : (
            <span key={i}>{part}</span>
          )
        )}
      </span>
    );
  };

  const handleSelect = (link: string) => {
    setIsOpen(false);
    setSearchTerm("");
    requestNavigation(() => navigate(link));
  };

  return (
    <div ref={wrapperRef} className="relative w-full max-w-md hidden md:block z-50">
      <div className="relative">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input 
          type="text" 
          placeholder="Busca global em todo o sistema..." 
          className="w-full bg-muted/50 pl-9 pr-10 border-border focus-visible:ring-1 h-9 text-xs"
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => {
            if (searchTerm.length > 0) setIsOpen(true);
          }}
        />
        {isFetching && (
          <Loader2 className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-muted-foreground" />
        )}
      </div>

      {isOpen && debouncedTerm.length > 0 && (
        <div className="absolute top-full mt-2 w-full bg-popover border border-border rounded-lg shadow-lg overflow-hidden flex flex-col z-[100] max-h-[min(460px,75vh)]">
          {results.length === 0 && !isFetching ? (
            <div className="p-4 text-center text-sm text-muted-foreground">
              Nenhum resultado encontrado para "{debouncedTerm}".
            </div>
          ) : (
            <div className="overflow-y-auto max-h-[min(460px,75vh)] p-1.5 flex flex-col gap-0.5">
              {results.map((result) => (
                <button
                  key={`${result.type}-${result.id}`}
                  onClick={() => handleSelect(result.link)}
                  className="w-full text-left p-2 hover:bg-muted rounded-md transition-colors flex gap-3 group items-start"
                >
                  <div className="shrink-0 mt-0.5 bg-background p-1.5 rounded-md border border-border group-hover:border-primary/40 transition-colors">
                    {getIconForType(result.type)}
                  </div>
                  <div className="flex flex-col overflow-hidden w-full">
                    <span className="text-[11px] text-muted-foreground font-medium truncate">
                      {result.path}
                    </span>
                    <span className="text-sm font-medium text-foreground truncate">
                      {highlightText(result.title, debouncedTerm)}
                    </span>
                    {result.snippet && (
                      <span className="text-xs text-muted-foreground truncate mt-0.5">
                        {highlightText(result.snippet, debouncedTerm)}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
