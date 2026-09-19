# Banco de Memória e Decisões de Arquitetura

Este arquivo contém todas as decisões-chave do projeto SCTI 2. Eu devo consultá-lo sempre para não cometer erros ou esquecer as definições aprovadas pelo usuário.

## Decisões Tomadas:
- **Repositório e Pacotes:** Optou-se por padronizar todo o repositório com NPM (Remoção do Bun lock).
- **Backend Framework:** Node.js com Express.js, focando na facilidade de manutenção (maior aderência ao mercado e estabilidade).
- **Armazenamento de Arquivos:** Os arquivos físicos (PDFs, Imagens) serão salvos diretamente em disco (pasta `uploads` localmente, e uma pasta dedicada no Windows Server de Produção). O banco de dados salva apenas o caminho/link do arquivo, otimizando performance e backups.
- **Comunicação Tempo Real (Recados):** Adotou-se o uso de WebSockets (via socket.io) para atualizações imediatas, ao invés de Polling periódico.
- **Segurança (Rede):** Como a ferramenta vai rodar apenas na LAN (internamente), HTTP simples foi aprovado (sem exigência de SSL).
- **Banco de Dados:** PostgreSQL com Prisma ORM rodando via Podman (no desenvolvimento via Bazzite).
- **Execução de Comandos (Distrobox):** Toda execução de comandos Node/NPM/Prisma deve ser feita DENTRO do ambiente isolado (Distrobox `scti-dev`), utilizando o comando `distrobox enter scti-dev -- <comando>` ou similar, visto que o host imutável não possui essas ferramentas globais (exceto Git e Podman).
- **Gestão de Versão (Git):** Realizar commits frequentemente, sempre após finalizar um pacote de mudanças significativas ou concluir a implementação de uma funcionalidade relevante solicitada pelo usuário. Não deixar acumular muitas alterações sem commitar.
- **Inventário e Controle de Dispositivos:**
  - O estoque é subdividido em: `Total = Disponível + Disp. c/ Avaria + Em Uso`.
  - Itens cadastrados no controle (Celulares/Tablets, Coletores, Notebooks) selecionam modelos existentes na categoria vinculada do inventário.
  - Ao vincular um item ao controle, `Em Uso` aumenta em 1 e `Disponível` (ou `Disp. c/ Avaria`, se marcado) diminui em 1.
  - Na devolução/exclusão do controle, um modal de confirmação permite sinalizar se o item retorna em bom estado (`Disponível + 1`) ou com avaria (`Disp. c/ Avaria + 1`), mantendo o total patrimonial intacto.
- **Controle de Saídas e Custódia do Inventário (Alocações):**
  - Toda saída de itens do inventário geral marcada para "Em Uso" registra uma custódia na tabela `InventoryAllocation`.
  - A alocação armazena: `recipient` (destinatário/colaborador/setor), `branchId` (filial), `checkoutDate` (data de entrega), `quantity` e `notes`.
  - O fluxo de devolução é realizado através do endpoint `POST /inventory/allocations/:id/return` com modal de 1 clique, permitindo devolução total ou parcial e sinalização de retorno "Em bom estado" (`qtyAvailable + 1`) ou "Com avaria" (`qtyDefective + 1`).
  - Na tela `Inventory.tsx`, a navegação é segmentada entre "Estoque Geral" e a aba dedicada "Saídas & Em Uso", e o `ItemDetailsModal` expõe a lista nominal de quem está com o item sob custódia.
- **Modais de Confirmação:** Padronização com o componente `<ConfirmDialog>`, substituindo alerts e diálogos nativos.
- **Identidade Visual e Avatares de Usuários:**
  - O campo `avatar` armazena o caminho relativo (`/uploads/...`) da imagem gravada em disco.
  - O helper `getAvatarUrl` (`src/lib/utils.ts`) deve ser sempre utilizado no Frontend para resolver a URL correta (lidando com proxy do Vite e domínios de produção).
  - Todas as queries do Prisma que projetam usuários (solicitantes, responsáveis, autores de avisos/artigos, remetentes de mensagens) DEVEM incluir `avatar: true` no `select`.
  - Atualizações de perfil emitem o evento Socket.io `user:updated`, que invalida as queries relevantes e atualiza o estado local de autenticação em tempo real para todos os clientes conectados sem necessidade de reload.
  - Componentes visuais utilizam `<Avatar>` com `<AvatarImage>` e `<AvatarFallback className={`${getAvatarColor(name)} text-white`}>`.
- **Matriz de Permissões RBAC e Cache (TanStack Query):**
  - As definições e consultas da chave `['settings', 'RBAC_MATRIX']` são centralizadas em `Frontend/src/lib/rbac.ts` através da função `fetchRbacMatrix` e `normalizeMatrix`.
  - Queries do TanStack Query não devem ter efeitos colaterais (como `setLocalMatrix`) dentro de `queryFn`, pois quando o dado já se encontra fresco no cache o `queryFn` não é executado novamente.
  - Componentes de formulário/matriz usam `localMatrix || serverMatrix || normalizeMatrix({})` e sincronizam via `useEffect`, garantindo renderização imediata sem spinners infinitos.

- **Geração de Relatórios Formais (PDF e Excel):**
  - Implementação client-side com `jspdf`, `jspdf-autotable` e `exceljs`, garantindo performance instantânea no navegador sem dependências pesadas no backend.
  - Disponível nas 4 telas principais de patrimônio da TI: **Inventário Geral**, **Celulares & Tablets**, **Coletores de Dados** e **Computadores/Notebooks**.
  - **Identidade Visual Corporativa:**
    - Cabeçalho padronizado contendo o nome da empresa (**Serrana Distribuidora**), indicação expressa de **Departamento de Tecnologia da Informação (TI)**, título formal do documento, data/hora de emissão e usuário emissor.
    - Logotipo oficial carregado a partir de `Frontend/public/Logo-serrana.png` (ou `logo.png`) com preservação de proporção e fallback elegante.
    - Rodapé com paginação automática (`Página X de Y`) e nota de confidencialidade/uso interno.
  - **Filtros Dinâmicos:** O modal `<ExportReportModal />` herda os filtros ativos na tela (Filial, Situação/Status, Tipo/Categoria, Busca) e permite ajustes finos antes do download.
  - **Inventário com Custódia Nominal:** Checkbox opcional que inclui detalhamento de com quem está cada item em uso (destinatário, filial, data de saída, quantidade). No Excel, gera automaticamente a aba adicional "Custódia Detalhada".
  - **Segurança (Cybersecurity):** Credenciais e senhas de e-mails/contas gravadas nos controles jamais são incluídas nos relatórios gerados.

- **Cache Atômico e Revalidação sem Recarregar Página:**
  - Implementado utilitário `atomicCache` (`Frontend/src/lib/cacheUtils.ts`) que manipula o cache em memória do TanStack Query (`queryClient.setQueriesData`) de forma atômica e reativa.
  - Ao criar, editar ou excluir registros (ferramentas internas, cadastros base, senhas, usuários, itens do inventário e categorias), as listas em cache são atualizadas atomicamente de imediato (`addItem`, `updateItem`, `removeItem`, `patchItem`), preservando os itens inalterados em cache e refletindo instantaneamente na interface sem necessidade de F5.
  - Configuração do TanStack Query em `App.tsx`: `staleTime: 10_000` (10s para revalidação suave em background), `gcTime: 10 * 60 * 1000` (10 minutos preservando o cache em memória) e `refetchOnMount: true` (renderiza o cache imediatamente ao montar a página e sincroniza dados em segundo plano).
  - No backend (`Backend/src/server.ts`), desativado o `etag` (`app.set('etag', false)`) e aplicado middleware em `/api` com cabeçalhos `Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate`, `Pragma: no-cache` e `Expires: 0` para evitar respostas HTTP 304 ou armazenamento estático desatualizado pelo navegador nas rotas de API.

> **Aviso ao Agente:** Todo novo framework inserido, regra de linting peculiar ou padrão arquitetural diferente adotado durante o desenvolvimento, deverá ser documentado aqui.

## Padrões de Interface (UI)

### 1. Modais de Detalhes (Visualização)
- **Cabeçalho:** Tags (prioridade, status) no topo esquerdo, ID/Número no topo direito e título.
- **Divisor:** Linha horizontal de borda sob o título.
- **Seção de Metadados:** Grid de 2 colunas com título/valor (ex: texto menor cinza para rótulo e texto normal para valor).
- **Descrição:** Título da seção seguido por caixa `border`, `rounded-md` e fundo `bg-background` contendo o texto (não solto).
- **Anexos:** Exibidos em bloco de largura total, cantos arredondados, fundo cinza e ícone de download alinhado à direita.

### 2. Edição de Anexos (Formulários)
- O botão "Selecionar Arquivos" deve ter largura total (`w-full`) com o clipe.
- Anexos listados verticalmente abaixo.
- Cada anexo em bloco `w-full`, `bg-muted/30`, borda sutil, nome truncado à esquerda, ícone de lixeira (vermelho) fixo à direita.

### 3. Rodapés de Diálogos e Modais (DialogFooter)
- **Espaçamento entre botões:** Sempre utilizar `gap-3` (ou `gap-2.5`) e separador superior (`pt-4 border-t mt-2 flex flex-row justify-end`).
- **Aviso:** Nunca utilizar `sm:gap-0` no `DialogFooter`, pois em telas desktop (>= 640px) isso remove o espaçamento e cola os botões de ação.
- **Cards de seleção/checkbox:** Devem utilizar os tokens semânticos (`bg-muted/50 border border-border`, `text-foreground font-semibold` e `text-muted-foreground`) garantindo excelente contraste e legibilidade tanto em tema claro quanto escuro.

### 4. Microcopy e Legendas Enxutas (Menos é Mais)
- **Subtítulos de Modais/Diálogos:** Não incluir textos óbvios ou explicativos redundantes (ex: *"Exporte os dados com filtros e identidade..."*, *"Dar baixa na custódia e retornar unidades..."*, *"Crie uma nova demanda..."*). O título do modal deve ser conciso e autoexplicativo. Se o componente exigir `DialogDescription` por acessibilidade, use `className="sr-only"`.
- **Botões Seletores e Toggle Cards:** Devem conter apenas ícone e nome do formato/opção (ex: "PDF Executivo", "Excel (.xlsx)"), sem adicionar legendas óbvias em parágrafos abaixo.
- **Formulários:** Evitar adicionar textos auxiliares para conceitos autoexplicativos ou fórmulas óbvias.

### 5. Isolamento de Eventos em Tabelas e Modais de Detalhes
- **Propagação de Cliques em Linhas (`TableRow`):** Linhas de tabela que abrem o modal de detalhes (`setDetailsModalOpen`) devem obrigatoriamente possuir verificação defensiva contra elementos interativos:
  ```tsx
  onClick={(e) => {
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, [role="menuitem"], .no-row-click')) return;
    setSelectedRecord(item);
    setDetailsModalOpen(true);
  }}
  ```
- **Ícones de Visualização ("Olhinho"), Cópia e Células Interativas:** Os botões internos das células (como alternar visibilidade de senhas ou copiar valores) devem sempre invocar `e.stopPropagation()` no `onClick` e possuir células com `onClick={e => e.stopPropagation()}`.
- **DropdownMenu e Prevenção de Fall-Through:** `DropdownMenuTrigger` e `DropdownMenuItem` no componente base `Frontend/src/components/ui/dropdown-menu.tsx` possuem `stopPropagation` em `onClick` e `onPointerDown`, prevenindo que a seleção de itens de menu (como "Editar" ou "Excluir") propague para as linhas ou dispare o modal de detalhes por fall-through do navegador.

### 6. Editor Rich Text (TipTap / Base de Conhecimento)
- **Checklists e Task Lists:**
  - Em `knowledge-editor.css`, listas de tarefas (`ul[data-type="taskList"]` e `li[data-type="taskItem"]`) utilizam `display: flex !important; flex-direction: row !important; align-items: flex-start !important;`.
  - As regras genéricas de `li` possuem `:not([data-type="taskItem"])` para não impor `display: list-item`, prevenindo quebras de linha que empurravam o texto para baixo do checkbox.
- **Blocos de Código (`CustomCodeBlock`):**
  - Elementos flutuantes dentro de `NodeViewWrapper` (como o botão de copiar) possuem obrigatoriamente `contentEditable={false}` e `tabIndex={-1}`.
  - O `contentEditable={false}` impede que o navegador torne o botão editável, evitando que o usuário digite dentro dele ou cause crash no ProseMirror ao apagá-lo.
  - **Quebra de Linha e Espaçamento de Cópia:** Blocos de código (`pre` e `code`) utilizam `white-space: pre-wrap !important; word-break: break-word !important; overflow-wrap: anywhere !important;` tanto no editor quanto no leitor. O container possui `padding-right: 3.5rem !important;` para garantir que o texto quebre linhas de forma fluida antes do botão flutuante de copiar, eliminando scrollbars horizontais e sobreposição visual.

### 7. Sistema de Termos de Responsabilidade e Posse (Equipamentos)
- **Objetivo:** Substituir a ferramenta desktop externa em Python (`controle_termos` - STRS), integrando nativamente ao SCTI 2 a emissão, ciclo de vida e histórico de Termos de Posse e Responsabilidade de aparelhos corporativos.
- **Modelagem e Relacionamentos (`ResponsibilityTerm`):**
  - Modelo Prisma `ResponsibilityTerm` com status `ACTIVE`, `RETURNED` e `CANCELED`.
  - Campos completos para salvaguarda jurídica e patrimonial: `authCode` (código de autenticidade único `SCTI-TR-YYYY-XXXX-XXXX`), `recipientName`, `recipientCpf`, `recipientRole`, `recipientSector`, `recipientEmail`, `recipientPhone`, `deviceName`, `serialOrImei`, `deviceValue`, `chipNumber`, `accessories` (JSON/Array de strings), `deliveryCondition`, `deliveryDate`, `expectedReturnDate`, `notes`, `returnDate`, `returnCondition`.
  - Relacionamentos com `Branch`, `User` (técnico responsável), `InventoryAllocation` (saída/em uso no inventário) e com os dispositivos de controle (`mobileDeviceId`, `notebookId`, `dataCollectorId`).
- **Sincronização Bidirecional (Controle ↔ Inventário ↔ Termos):**
  - **Criação de Aparelho / Saída:**
    - Ao cadastrar um Celular, Tablet, Computador ou Coletor, ou ao realizar uma saída/alocação no Inventário, o usuário pode marcar `[x] Gerar Termo de Responsabilidade e Posse`.
    - Isso expande os campos necessários (CPF, identificador Serial/IMEI, valor estimado, condição de entrega, previsão de devolução e checklist de acessórios).
# Banco de Memória e Decisões de Arquitetura

Este arquivo contém todas as decisões-chave do projeto SCTI 2. Eu devo consultá-lo sempre para não cometer erros ou esquecer as definições aprovadas pelo usuário.

## Decisões Tomadas:
- **Repositório e Pacotes:** Optou-se por padronizar todo o repositório com NPM (Remoção do Bun lock).
- **Backend Framework:** Node.js com Express.js, focando na facilidade de manutenção (maior aderência ao mercado e estabilidade).
- **Armazenamento de Arquivos:** Os arquivos físicos (PDFs, Imagens) serão salvos diretamente em disco (pasta `uploads` localmente, e uma pasta dedicada no Windows Server de Produção). O banco de dados salva apenas o caminho/link do arquivo, otimizando performance e backups.
- **Comunicação Tempo Real (Recados):** Adotou-se o uso de WebSockets (via socket.io) para atualizações imediatas, ao invés de Polling periódico.
- **Segurança (Rede):** Como a ferramenta vai rodar apenas na LAN (internamente), HTTP simples foi aprovado (sem exigência de SSL).
- **Banco de Dados:** PostgreSQL com Prisma ORM rodando via Podman (no desenvolvimento via Bazzite).
- **Execução de Comandos (Distrobox):** Toda execução de comandos Node/NPM/Prisma deve ser feita DENTRO do ambiente isolado (Distrobox `scti-dev`), utilizando o comando `distrobox enter scti-dev -- <comando>` ou similar, visto que o host imutável não possui essas ferramentas globais (exceto Git e Podman).
- **Gestão de Versão (Git):** Realizar commits frequentemente, sempre após finalizar um pacote de mudanças significativas ou concluir a implementação de uma funcionalidade relevante solicitada pelo usuário. Não deixar acumular muitas alterações sem commitar.
- **Inventário e Controle de Dispositivos:**
  - O estoque é subdividido em: `Total = Disponível + Disp. c/ Avaria + Em Uso`.
  - Itens cadastrados no controle (Celulares/Tablets, Coletores, Notebooks) selecionam modelos existentes na categoria vinculada do inventário.
  - Ao vincular um item ao controle, `Em Uso` aumenta em 1 e `Disponível` (ou `Disp. c/ Avaria`, se marcado) diminui em 1.
  - Na devolução/exclusão do controle, um modal de confirmação permite sinalizar se o item retorna em bom estado (`Disponível + 1`) ou com avaria (`Disp. c/ Avaria + 1`), mantendo o total patrimonial intacto.
- **Controle de Saídas e Custódia do Inventário (Alocações):**
  - Toda saída de itens do inventário geral marcada para "Em Uso" registra uma custódia na tabela `InventoryAllocation`.
  - A alocação armazena: `recipient` (destinatário/colaborador/setor), `branchId` (filial), `checkoutDate` (data de entrega), `quantity` e `notes`.
  - O fluxo de devolução é realizado através do endpoint `POST /inventory/allocations/:id/return` com modal de 1 clique, permitindo devolução total ou parcial e sinalização de retorno "Em bom estado" (`qtyAvailable + 1`) ou "Com avaria" (`qtyDefective + 1`).
  - Na tela `Inventory.tsx`, a navegação é segmentada entre "Estoque Geral" e a aba dedicada "Saídas & Em Uso", e o `ItemDetailsModal` expõe a lista nominal de quem está com o item sob custódia.
- **Modais de Confirmação:** Padronização com o componente `<ConfirmDialog>`, substituindo alerts e diálogos nativos.
- **Identidade Visual e Avatares de Usuários:**
  - O campo `avatar` armazena o caminho relativo (`/uploads/...`) da imagem gravada em disco.
  - O helper `getAvatarUrl` (`src/lib/utils.ts`) deve ser sempre utilizado no Frontend para resolver a URL correta (lidando com proxy do Vite e domínios de produção).
  - Todas as queries do Prisma que projetam usuários (solicitantes, responsáveis, autores de avisos/artigos, remetentes de mensagens) DEVEM incluir `avatar: true` no `select`.
  - Atualizações de perfil emitem o evento Socket.io `user:updated`, que invalida as queries relevantes e atualiza o estado local de autenticação em tempo real para todos os clientes conectados sem necessidade de reload.
  - Componentes visuais utilizam `<Avatar>` com `<AvatarImage>` e `<AvatarFallback className={`${getAvatarColor(name)} text-white`}>`.
- **Matriz de Permissões RBAC e Cache (TanStack Query):**
  - As definições e consultas da chave `['settings', 'RBAC_MATRIX']` são centralizadas em `Frontend/src/lib/rbac.ts` através da função `fetchRbacMatrix` e `normalizeMatrix`.
  - Queries do TanStack Query não devem ter efeitos colaterais (como `setLocalMatrix`) dentro de `queryFn`, pois quando o dado já se encontra fresco no cache o `queryFn` não é executado novamente.
  - Componentes de formulário/matriz usam `localMatrix || serverMatrix || normalizeMatrix({})` e sincronizam via `useEffect`, garantindo renderização imediata sem spinners infinitos.

- **Geração de Relatórios Formais (PDF e Excel):**
  - Implementação client-side com `jspdf`, `jspdf-autotable` e `exceljs`, garantindo performance instantânea no navegador sem dependências pesadas no backend.
  - Disponível nas 4 telas principais de patrimônio da TI: **Inventário Geral**, **Celulares & Tablets**, **Coletores de Dados** e **Computadores/Notebooks**.
  - **Identidade Visual Corporativa:**
    - Cabeçalho padronizado contendo o nome da empresa (**Serrana Distribuidora**), indicação expressa de **Departamento de Tecnologia da Informação (TI)**, título formal do documento, data/hora de emissão e usuário emissor.
    - Logotipo oficial carregado a partir de `Frontend/public/Logo-serrana.png` (ou `logo.png`) com preservação de proporção e fallback elegante.
    - Rodapé com paginação automática (`Página X de Y`) e nota de confidencialidade/uso interno.
  - **Filtros Dinâmicos:** O modal `<ExportReportModal />` herda os filtros ativos na tela (Filial, Situação/Status, Tipo/Categoria, Busca) e permite ajustes finos antes do download.
  - **Inventário com Custódia Nominal:** Checkbox opcional que inclui detalhamento de com quem está cada item em uso (destinatário, filial, data de saída, quantidade). No Excel, gera automaticamente a aba adicional "Custódia Detalhada".
  - **Segurança (Cybersecurity):** Credenciais e senhas de e-mails/contas gravadas nos controles jamais são incluídas nos relatórios gerados.

- **Cache Atômico e Revalidação sem Recarregar Página:**
  - Implementado utilitário `atomicCache` (`Frontend/src/lib/cacheUtils.ts`) que manipula o cache em memória do TanStack Query (`queryClient.setQueriesData`) de forma atômica e reativa.
  - Ao criar, editar ou excluir registros (ferramentas internas, cadastros base, senhas, usuários, itens do inventário e categorias), as listas em cache são atualizadas atomicamente de imediato (`addItem`, `updateItem`, `removeItem`, `patchItem`), preservando os itens inalterados em cache e refletindo instantaneamente na interface sem necessidade de F5.
  - Configuração do TanStack Query em `App.tsx`: `staleTime: 10_000` (10s para revalidação suave em background), `gcTime: 10 * 60 * 1000` (10 minutos preservando o cache em memória) e `refetchOnMount: true` (renderiza o cache imediatamente ao montar a página e sincroniza dados em segundo plano).
  - No backend (`Backend/src/server.ts`), desativado o `etag` (`app.set('etag', false)`) e aplicado middleware em `/api` com cabeçalhos `Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate`, `Pragma: no-cache` e `Expires: 0` para evitar respostas HTTP 304 ou armazenamento estático desatualizado pelo navegador nas rotas de API.

> **Aviso ao Agente:** Todo novo framework inserido, regra de linting peculiar ou padrão arquitetural diferente adotado durante o desenvolvimento, deverá ser documentado aqui.

## Padrões de Interface (UI)

### 1. Modais de Detalhes (Visualização)
- **Cabeçalho:** Tags (prioridade, status) no topo esquerdo, ID/Número no topo direito e título.
- **Divisor:** Linha horizontal de borda sob o título.
- **Seção de Metadados:** Grid de 2 colunas com título/valor (ex: texto menor cinza para rótulo e texto normal para valor).
- **Descrição:** Título da seção seguido por caixa `border`, `rounded-md` e fundo `bg-background` contendo o texto (não solto).
- **Anexos:** Exibidos em bloco de largura total, cantos arredondados, fundo cinza e ícone de download alinhado à direita.

### 2. Edição de Anexos (Formulários)
- O botão "Selecionar Arquivos" deve ter largura total (`w-full`) com o clipe.
- Anexos listados verticalmente abaixo.
- Cada anexo em bloco `w-full`, `bg-muted/30`, borda sutil, nome truncado à esquerda, ícone de lixeira (vermelho) fixo à direita.

### 3. Rodapés de Diálogos e Modais (DialogFooter)
- **Espaçamento entre botões:** Sempre utilizar `gap-3` (ou `gap-2.5`) e separador superior (`pt-4 border-t mt-2 flex flex-row justify-end`).
- **Aviso:** Nunca utilizar `sm:gap-0` no `DialogFooter`, pois em telas desktop (>= 640px) isso remove o espaçamento e cola os botões de ação.
- **Cards de seleção/checkbox:** Devem utilizar os tokens semânticos (`bg-muted/50 border border-border`, `text-foreground font-semibold` e `text-muted-foreground`) garantindo excelente contraste e legibilidade tanto em tema claro quanto escuro.

### 4. Microcopy e Legendas Enxutas (Menos é Mais)
- **Subtítulos de Modais/Diálogos:** Não incluir textos óbvios ou explicativos redundantes (ex: *"Exporte os dados com filtros e identidade..."*, *"Dar baixa na custódia e retornar unidades..."*, *"Crie uma nova demanda..."*). O título do modal deve ser conciso e autoexplicativo. Se o componente exigir `DialogDescription` por acessibilidade, use `className="sr-only"`.
- **Botões Seletores e Toggle Cards:** Devem conter apenas ícone e nome do formato/opção (ex: "PDF Executivo", "Excel (.xlsx)"), sem adicionar legendas óbvias em parágrafos abaixo.
- **Formulários:** Evitar adicionar textos auxiliares para conceitos autoexplicativos ou fórmulas óbvias.

### 5. Isolamento de Eventos em Tabelas e Modais de Detalhes
- **Propagação de Cliques em Linhas (`TableRow`):** Linhas de tabela que abrem o modal de detalhes (`setDetailsModalOpen`) devem obrigatoriamente possuir verificação defensiva contra elementos interativos:
  ```tsx
  onClick={(e) => {
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, [role="menuitem"], .no-row-click')) return;
    setSelectedRecord(item);
    setDetailsModalOpen(true);
  }}
  ```
- **Ícones de Visualização ("Olhinho"), Cópia e Células Interativas:** Os botões internos das células (como alternar visibilidade de senhas ou copiar valores) devem sempre invocar `e.stopPropagation()` no `onClick` e possuir células com `onClick={e => e.stopPropagation()}`.
- **DropdownMenu e Prevenção de Fall-Through:** `DropdownMenuTrigger` e `DropdownMenuItem` no componente base `Frontend/src/components/ui/dropdown-menu.tsx` possuem `stopPropagation` em `onClick` e `onPointerDown`, prevenindo que a seleção de itens de menu (como "Editar" ou "Excluir") propague para as linhas ou dispare o modal de detalhes por fall-through do navegador.

### 6. Editor Rich Text (TipTap / Base de Conhecimento)
- **Checklists e Task Lists:**
  - Em `knowledge-editor.css`, listas de tarefas (`ul[data-type="taskList"]` e `li[data-type="taskItem"]`) utilizam `display: flex !important; flex-direction: row !important; align-items: flex-start !important;`.
  - As regras genéricas de `li` possuem `:not([data-type="taskItem"])` para não impor `display: list-item`, prevenindo quebras de linha que empurravam o texto para baixo do checkbox.
- **Blocos de Código (`CustomCodeBlock`):**
  - Elementos flutuantes dentro de `NodeViewWrapper` (como o botão de copiar) possuem obrigatoriamente `contentEditable={false}` e `tabIndex={-1}`.
  - O `contentEditable={false}` impede que o navegador torne o botão editável, evitando que o usuário digite dentro dele ou cause crash no ProseMirror ao apagá-lo.
  - **Quebra de Linha e Espaçamento de Cópia:** Blocos de código (`pre` e `code`) utilizam `white-space: pre-wrap !important; word-break: break-word !important; overflow-wrap: anywhere !important;` tanto no editor quanto no leitor. O container possui `padding-right: 3.5rem !important;` para garantir que o texto quebre linhas de forma fluida antes do botão flutuante de copiar, eliminando scrollbars horizontais e sobreposição visual.

### 7. Sistema de Termos de Responsabilidade e Posse (Equipamentos)
- **Objetivo:** Substituir a ferramenta desktop externa em Python (`controle_termos` - STRS), integrando nativamente ao SCTI 2 a emissão, ciclo de vida e histórico de Termos de Posse e Responsabilidade de aparelhos corporativos.
- **Modelagem e Relacionamentos (`ResponsibilityTerm`):**
  - Modelo Prisma `ResponsibilityTerm` com status `ACTIVE`, `RETURNED` e `CANCELED`.
  - Campos completos para salvaguarda jurídica e patrimonial: `authCode` (código de autenticidade único `SCTI-TR-YYYY-XXXX-XXXX`), `recipientName`, `recipientCpf`, `recipientRole`, `recipientSector`, `recipientEmail`, `recipientPhone`, `deviceName`, `serialOrImei`, `deviceValue`, `chipNumber`, `accessories` (JSON/Array de strings), `deliveryCondition`, `deliveryDate`, `expectedReturnDate`, `notes`, `returnDate`, `returnCondition`.
  - Relacionamentos com `Branch`, `User` (técnico responsável), `InventoryAllocation` (saída/em uso no inventário) e com os dispositivos de controle (`mobileDeviceId`, `notebookId`, `dataCollectorId`).
- **Sincronização Bidirecional (Controle ↔ Inventário ↔ Termos):**
  - **Criação de Aparelho / Saída:**
    - Ao cadastrar um Celular, Tablet, Computador ou Coletor, ou ao realizar uma saída/alocação no Inventário, o usuário pode marcar `[x] Gerar Termo de Responsabilidade e Posse`.
    - Isso expande os campos necessários (CPF, identificador Serial/IMEI, valor estimado, condição de entrega, previsão de devolução e checklist de acessórios).
    - O sistema cria o registro no módulo correspondente, deduz o saldo em estoque, cria a alocação na aba **"Em Uso"** do Inventário e gera o `ResponsibilityTerm` com status `ACTIVE`. O PDF é gerado e baixado automaticamente.
  - **Edição:**
    - Caso um aparelho tenha sido criado sem termo, o usuário pode editá-lo no controle e marcar para gerar o termo. O termo é gerado retroativamente e vinculado ao aparelho.
  - **Devolução / Exclusão:**
    - Ao excluir um aparelho no controle ou registrar devolução no inventário, a alocação é marcada como devolvida (`RETURNED`), o saldo de estoque retorna ao inventário (normal ou como avariado, conforme seleção do usuário), e o `ResponsibilityTerm` tem seu status alterado para `RETURNED`, registrando a data e a condição de devolução.
    - O termo NUNCA é apagado fisicamente, permanecendo consultável na aba **"Termos de Posse"** do Inventário com histórico completo e possibilidade contínua de download do PDF.
- **Chancela Eletrônica de TI (Assinatura Digital sem Papel):**
  - Substitui a assinatura física manual do técnico de TI por um carimbo/selo digital com fé pública e validade corporativa.
  - Exibe o código de validação institucional (`authCode`), data/hora exata do registro e credenciais do técnico da TI responsável, viabilizando operações remotas com filiais em outros estados sem necessidade de envio de papel físico. O colaborador recebedor assina digitalmente ou via canhoto conforme a política da empresa.
- **Design e Identidade Visual do PDF (`reportService.ts`):**
  - Alinhado com o padrão institucional (paleta azul marinho `#1e3a8a`, tipografia limpa, tabela de identificação do equipamento e acessórios, 5 cláusulas jurídicas e declaração de responsabilidade), sem termos desnecessários ou campos herdados de GLPI.
  - **Nome Dinâmico do Sistema:** O nome do sistema nos rodapés dos relatórios e na chancela digital do termo é obtido dinamicamente da configuração `COMPANY_NAME` salva no banco de dados (aba "Identidade" nas Configurações, ex: `"SCTI - Serrana"`), eliminando referências fixas como "SCTI 2".
  - **Espaçamento de Cláusulas (Seção 4):** Adicionado espaçamento inicial (`currentY += 3.5`) antes do primeiro item das cláusulas de responsabilidade, prevenindo que o texto fique colado na tarja do título da seção.
- **Separação Rigorosa de Dados (Aparelho vs. Colaborador):**
  - Os formulários padrão dos módulos de controle (Celulares/Tablets, PCs e Coletores) tratam exclusivamente dos dados DO APARELHO (ex: número da linha/chip, e-mail/conta do dispositivo como Google/Apple).
  - Ao marcar a geração de termo de responsabilidade, os dados do colaborador recebedor (`recipientCpf`, `recipientEmail`, `recipientPhone`) tornam-se estritamente obrigatórios.
  - O campo `deviceEmail` foi incorporado ao modelo `ResponsibilityTerm` e à Seção 2 do PDF de Termo ("E-mail Aparelho:"). No modal de saída rápida do inventário (`QuickAddModal`), "Linha / Chip" e "E-mail do Aparelho" são disponibilizados de forma opcional para especificação completa do equipamento.
- **Resiliência e Fallback para Aparelhos Fora do Inventário:**
  - Quando um aparelho é cadastrado ou excluído sem possuir correspondência exata no catálogo `InventoryItem`, o sistema aplica um fallback resiliente (`inventoryHelper.ts`): a emissão e a transição de status do `ResponsibilityTerm` (para `RETURNED`) são executadas com integridade relacional, prevenindo erros 404/500 e duplicações.
  - Bloqueio de submissão concorrente (`isSubmitting`) implementado em todos os modais de cadastro para impedir duplicação acidental de registros por cliques múltiplos.
- **Ciclo de Vida do PDF e Formatação Temporal (`reportService.ts`):**
  - Implementação de `parseTermDate` no frontend e `parseLocalDate` (`Backend/src/utils/dateHelper.ts`) no backend, eliminando de forma definitiva o bug de regressão de data (onde strings `YYYY-MM-DD` eram convertidas para UTC 00:00:00 e no fuso de Brasília `-03:00` recuavam para o dia anterior às 21:00).
  - O campo de data de saída no modal de inventário (`QuickAddModal`) adota `datetime-local` com preenchimento padrão do instante atual local. Nas tabelas e modais de alocação, strings legadas em meia-noite UTC são formatadas sem retrocesso de dia.
  - O campo de status no cabeçalho do PDF foi removido a pedido do usuário (mantendo-se o status na Seção 2 - Especificações do Equipamento), mantendo o cabeçalho superior direito limpo com apenas o código de autenticação e a data/hora.
  - Em devoluções ou edições de termos, o cabeçalho do PDF atualiza para a data e hora exata da ação. A Seção 3 substitui a "Previsão de Devolução" por "Data de Devolução: DD/MM/AAAA [HH:mm]" acompanhada da condição de devolução.
- **Sincronização de Código de Autenticação (`authCode`):**
  - A rota `POST /inventory/transactions` retorna o objeto completo do termo criado (`term: createdTerm`). O frontend consome este retorno diretamente para a geração do PDF, assegurando que o código de autenticação impresso seja rigorosamente o mesmo gerado no banco de dados e listado nas tabelas do sistema.
- **Acessórios Inclusos e Customizados:**
  - Todos os formulários iniciam com checklist de acessórios desmarcado por padrão (`[]`).
  - Todas as páginas suportam adição dinâmica de acessórios customizados pelo usuário.
  - No modal de inventário (`QuickAddModal`), a lista reúne os acessórios de todas as categorias de equipamentos e inicia recolhida em um componente accordion com indicador expansível (seta).
