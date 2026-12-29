# Banco de Memória e Decisões de Arquitetura

Este arquivo contém todas as decisões-chave do projeto SCTI (Sistema de Controle da TI). Eu devo consultá-lo sempre para não cometer erros ou esquecer as definições aprovadas pelo usuário.

## Decisões Tomadas:
- **Repositório e Pacotes:** Optou-se por padronizar todo o repositório com NPM (Remoção do Bun lock).
- **Backend Framework:** Node.js com Express.js, focando na facilidade de manutenção (maior aderência ao mercado e estabilidade).
- **Armazenamento de Arquivos:** Os arquivos físicos (PDFs, Imagens) serão salvos diretamente em disco (pasta `uploads` localmente, e uma pasta dedicada no Windows Server de Produção). O banco de dados salva apenas o caminho/link do arquivo, otimizando performance e backups.
- **Comunicação Tempo Real (Recados):** Adotou-se o uso de WebSockets (via socket.io) para atualizações imediatas, ao invés de Polling periódico.
- **Segurança (Rede):** Como a ferramenta vai rodar apenas na LAN (internamente), HTTP simples foi aprovado (sem exigência de SSL).
- **Banco de Dados:** PostgreSQL com Prisma ORM rodando via Podman (no desenvolvimento via Bazzite).
- **Execução de Comandos (Distrobox):** Toda execução de comandos Node/NPM/Prisma deve ser feita DENTRO do ambiente isolado (Distrobox `scti-dev`), utilizando o comando `distrobox enter scti-dev -- <comando>` ou similar, visto que o host imutável não possui essas ferramentas globais (exceto Git e Podman).
- **Gestão de Versão (Git):** Realizar commits frequentemente, sempre após finalizar um pacote de mudanças significativas ou concluir a implementação de uma funcionalidade relevante solicitada pelo usuário. Não deixar acumular muitas alterações sem commitar.
- **Unificação do Inventário e Controles de Dispositivos (Fase 1):**
  - Descontinuadas e removidas as tabelas legadas isoladas (`MobileDevice`, `Notebook`, `DataCollector`) e suas rotas específicas.
  - Toda gestão de dispositivos e equipamentos é unificada sob `InventoryItem` e suas saídas nominais sob `InventoryAllocation`.
  - `InventoryAllocation` recebeu atributos operacionais de TI: `allocationType` (CELULAR_TABLET, NOTEBOOK_DESKTOP, COLETOR, OUTROS), `rca`, `phoneNumber` (linha/chip), `deviceEmail`, `devicePassword` (criptografado com AES-256-CBC) e `remoteUser`.
  - `ResponsibilityTerm` recebeu `quantity: Int @default(1)` e teve seus vínculos isolados legados removidos, mantendo a relação 1-para-1 direta com `InventoryAllocation`.
  - Na exclusão do termo (`deleteTerm`), se houver alocação ativa vinculada, o saldo pendente é devolvido ao estoque com registro de auditoria contábil (`InventoryTransaction`) e a alocação é removida em transação atômica.
  - Na devolução do termo (`returnTerm`) ou da alocação (`returnInventoryAllocation`), aceita-se devolução total ou parcial, e o termo de responsabilidade somente é marcado como `RETURNED` quando a quantidade devolvida atinge a totalidade alocada.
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
    - Cabeçalho padronizado contendo a chancela institucional do grupo (**GRUPO SERRANA**), indicação expressa de **Departamento de Tecnologia da Informação (TI)**, título formal do documento, data/hora de emissão e usuário emissor.
    - Conjunto de logotipos oficiais das 3 empresas do conglomerado carregados a partir da pasta `Frontend/public`: **Serrana Distribuidora** (`Logo-serrana.png`), **Decvet** (`LOGO-DECVET.png`) e **Thenda** (`LOGO-THENDA.png`), alinhados horizontalmente com divisores elegantes em proporção áurea e fallback seguro.
    - Na geração de planilhas Excel (.xlsx), cabeçalhos e títulos oficiais adotam a denominação **GRUPO SERRANA**.
    - Rodapé com paginação automática (`Página X de Y`) e nota de confidencialidade/uso interno do Grupo Serrana.
  - **Filtros Dinâmicos:** O modal `<ExportReportModal />` herda os filtros ativos na tela (Filial, Situação/Status, Tipo/Categoria, Busca) e permite ajustes finos antes do download.
  - **Inventário com Custódia Nominal:** Checkbox opcional que inclui detalhamento de com quem está cada item em uso (destinatário, filial, data de saída, quantidade). No Excel, gera automaticamente a aba adicional "Custódia Detalhada".
  - **Segurança (Cybersecurity):** Credenciais e senhas de e-mails/contas gravadas nos controles jamais são incluídas nos relatórios gerados.

- **Cache Atômico e Revalidação sem Recarregar Página:**
  - Implementado utilitário `atomicCache` (`Frontend/src/lib/cacheUtils.ts`) que manipula o cache em memória do TanStack Query (`queryClient.setQueriesData`) de forma atômica e reativa.
  - Ao criar, editar ou excluir registros (ferramentas internas, cadastros base, senhas, usuários, itens do inventário e categorias), as listas em cache são atualizadas atomicamente de imediato (`addItem`, `updateItem`, `removeItem`, `patchItem`), preservando os itens inalterados em cache e refletindo instantaneamente na interface sem necessidade de F5.
  - **Normalização Defensiva de Payloads:** Os métodos `addItem` e `updateItem` desaninham automaticamente objetos encapsulados (como `{ user: ... }`, `{ item: ... }` ou `{ data: ... }`) e validam a presença de `id` antes de injetar na lista de cache, prevenindo corrupção de arrays do TanStack Query e telas brancas causadas por propriedades indefinidas.
  - Configuração do TanStack Query em `App.tsx`: `staleTime: 10_000` (10s para revalidação suave em background), `gcTime: 10 * 60 * 1000` (10 minutos preservando o cache em memória) e `refetchOnMount: true` (renderiza o cache imediatamente ao montar a página e sincroniza dados em segundo plano).
  - No backend (`Backend/src/server.ts`), desativado o `etag` (`app.set('etag', false)`) e aplicado middleware em `/api` com cabeçalhos `Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate`, `Pragma: no-cache` e `Expires: 0` para evitar respostas HTTP 304 ou armazenamento estático desatualizado pelo navegador nas rotas de API.
- **Filtros Dinâmicos na Aba de Termos de Responsabilidade:**
  - Os dropdowns de Categoria e Filial na aba de Termos (`TermsTab.tsx`) são 100% dinâmicos, alimentados em tempo real pelas tabelas de Cadastros Base (`/inventory/categories` e `/branches`).
  - No backend (`termController.ts`), a filtragem por categoria opera com correspondência insensível a maiúsculas/minúsculas (`mode: 'insensitive'`) e suporta tanto o nome da categoria quanto termos legados e abreviações (ex: "Coletor" / "COLLECTOR", "PC" / "Computador"), sem colisão com o filtro de busca textual via operador `{ AND: andConditions }`.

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

### 8. Padrões de Máscaras e Validações de Entrada (Frontend & Backend)
- **Objetivo:** Garantir a integridade absoluta dos dados inseridos no sistema através de máscaras em tempo real no frontend e validações rígidas espelhadas no backend, eliminando comportamentos anômalos (como digitar letras em campos de número, salvar CPFs ou e-mails com formatos inválidos, ou quebras por IPs/MACs malformados).
- **Biblioteca Central de Máscaras e Validadores (`Frontend/src/lib/masks.ts`):**
  - **Máscaras suportadas:**
    - `cpf`: `000.000.000-00`
    - `phone`: Dinâmico `(00) 00000-0000` (11 dígitos) ou `(00) 0000-0000` (10 dígitos)
    - `currency`: Formatação monetária BRL (`R$ 0,00`) com helper `parseCurrency` para conversão em `number` float
    - `numeric`: Remove tudo que não for dígito (`replace(/\D/g, '')`)
    - `ip`: Endereçamento IPv4 (`0-255.0-255.0-255.0-255`)
    - `mac`: Endereço MAC de 6 octetos hexadecimais (`AA:BB:CC:DD:EE:FF`)
  - **Validadores no Frontend:** `isValidCpf` (algoritmo oficial com cálculo de dígitos verificadores e rejeição de sequências inválidas), `isValidEmail`, `isValidPhone`, `isValidIp`, `isValidMac` e `isValidUrl`.
- **Componente Base de Entrada (`Frontend/src/components/ui/input.tsx`):**
  - O componente `<Input />` aceita a prop `mask?: 'cpf' | 'phone' | 'currency' | 'numeric' | 'ip' | 'mac'` e `numericOnly?: boolean`.
  - **Tratamento de Campos Numéricos:** Quando `mask="numeric"` ou `numericOnly` é definido, o input automaticamente altera `type` para `"text"` e define `inputMode="numeric"`. Isso elimina as falhas crônicas do `type="number"` do HTML5 no navegador (onde caracteres como 'e', 'E', '+', '-' ou letras podem ser digitados e produzem valores vazios ou inesperados). No evento `onKeyDown`, teclas alfabéticas e caracteres inválidos são bloqueados em tempo de digitação, permitindo apenas dígitos e teclas de navegação/edição (Backspace, Tab, Delete, setas).
  - **Interceptação Transparente:** O `onChange` do `<Input />` intercepta o evento, formata o valor com `applyMask` e dispara o evento sintético para o formulário pai. Dessa forma, todos os formulários controlados (`value={val} onChange={e => setVal(e.target.value)}`) funcionam automaticamente com a máscara sem necessidade de refatorar a lógica de estado do React.
- **Validação Espelhada no Backend (`Backend/src/utils/validators.ts`):**
  - Métodos utilitários equivalentes aos do frontend: `isValidCpf`, `isValidEmail`, `isValidPhone`, `isValidIp`, `isValidMac`, `isValidUrl`, `isValidInteger` e `cleanDigits`.
  - **Campos de Configuração do Sistema (`settingsController.ts`):**
    - `MIN_PASSWORD_LENGTH`: número inteiro estrito entre 4 e 64.
    - `UPLOAD_LIMIT_MB`: número inteiro estrito entre 1 e 1024.
    - `DEFAULT_PASSWORD`: string com no mínimo 4 caracteres.
    - `SUPPORT_EMAIL`: formato de e-mail corporativo válido.
    - `SUPPORT_PHONE`: telefone válido com DDD (10 ou 11 dígitos).
    - `COMPANY_NAME`: string não vazia.
  - **Dispositivos e Termos de Responsabilidade (`termController.ts`, `inventoryController.ts`, `mobileDeviceController.ts`, `notebookController.ts`, `dataCollectorController.ts`):**
    - CPF do destinatário validado com algoritmo de dígitos verificadores e higienizado antes de gravar.
    - E-mail e telefone do destinatário validados.
    - E-mail e linha/chip do dispositivo validados quando informados.
    - Quantidades de itens de inventário e de transações validadas como inteiros não-negativos (`qty >= 0`) e quantidades de saída `>= 1`.
  - **Endereços de Rede (`ipController.ts`):**
    - IP obrigatoriamente validado contra formato IPv4 válido (4 octetos entre 0 e 255).
    - MAC Address validado contra formato hexadecimal de 6 pares separados por dois-pontos ou hífens.
- **Respostas de Erro de Validação:**
  - O servidor responde com HTTP 400 (`{ error: string }`), e o frontend intercepta e exibe alertas toast sem quebrar a interface ou permitir persistência de dados corrompidos.

### 9. Indicadores Visuais em Tempo Real (Recados e Tarefas)
- **Objetivo:** Notificar visualmente o usuário conectado sobre novos recados não lidos e tarefas atribuídas a ele, complementando as notificações toast com badges dinâmicos e atualizados via WebSockets em tempo real.
- **Menu Lateral (Sidebar):**
  - **Comunicação:** Exibe badge numérico no item pai "Comunicação" (com contagem total de recados não lidos) e no subitem "Recados". Em modo recolhido (collapsed), renderiza um ponto pulsante (`rose-500`) sobre o ícone.
  - **Tarefas:** Exibe badge com o número de tarefas atribuídas ao usuário logado que estão ativas/pendentes (`status not in ['DONE', 'ARCHIVED']`). Em modo recolhido, renderiza um ponto pulsante sobre o ícone.
- **Tela de Recados (`Messages.tsx`):**
  - Na coluna "Contatos", exibe um ponto pulsante no avatar do contato e uma pílula com o número exato de mensagens não lidas enviadas por aquele usuário específico.
  - Ao selecionar o contato para conversar, as mensagens são marcadas como lidas automaticamente (`PUT /api/messages/read/:senderId`), o socket `messagesRead` é emitido e o badge é limpo imediatamente no cache do TanStack Query.
- **Card de Tarefas no Dashboard (`StatsCards.tsx`):**
  - Quando houver tarefas atribuídas ao usuário logado (`tasksCount > 0`), o card "TAREFAS" recebe realce de borda sutil, tag pulsante *"Atribuídas"*, indicação *"para você"* e o ícone ganha destaque com anel pulsante (`animate-ping`).
  - O `Dashboard.tsx` escuta os eventos WebSockets `taskCreated` e `taskUpdated` para atualizar os contadores instantaneamente sem recarregar a tela.
- **Endpoints no Backend:**
  - `GET /api/messages/unread-count`: Retorna `{ total: number, bySender: Record<string, number> }` filtrando apenas mensagens não lidas dentro da janela de retenção de recados.
  - `PUT /api/messages/read/:senderId`: Marca como lidas as mensagens recebidas daquele remetente e emite o evento `messagesRead`.
  - `GET /api/tasks/my-count`: Retorna `{ count: number, awaitingApprovalCount: number }` onde `awaitingApprovalCount` contabiliza tarefas aguardando aprovação do solicitante logado.

### 10. Ciclo de Vida de Notificações, Agrupamento de Recados e Indicadores de Aprovação
- **Auto-Exclusão de Notificações ao Ler:**
  - Notificações são apagadas fisicamente do banco de dados (`NotificationController.markAsRead` e `markAllAsRead` executam `prisma.notification.deleteMany`) ao serem lidas, evitando acúmulo de notificações obsoletas.
  - Tanto o clique em uma notificação individual no cabeçalho quanto a ação "Marcar todas como lidas" removem as notificações de imediato na UI (remoção otimista) e no banco de dados.
  - No menu de notificações do `Header.tsx`, cada item possui um botão de fechar (`X`) no hover que permite dispensar/apagar a notificação sem navegar.
- **Agrupamento Inteligente de Notificações de Mensagens:**
  - O método `createOrUpdateMessageNotification` agrega notificações de um mesmo remetente com `entityId: senderId`. Quando um remetente envia múltiplas mensagens consecutivas, o sistema atualiza uma única notificação no banco e no painel (ex: *"X Novos Recados: Você tem X novos recados de [Nome]"*) em vez de criar dezenas de notificações repetidas.
- **Limpeza Automática por Contexto/Ação:**
  - Ao entrar na tela de recados e selecionar um contato (`Messages.tsx`), ou ao chamar `getMessages(otherUserId)`, as notificações do tipo `MESSAGE` vinculadas àquele `entityId` são apagadas automaticamente sem exigir clique no sino.
  - Ao aprovar uma tarefa individual ou confirmar um grupo de tarefas (`TaskController.confirmTask` e `confirmRequestAll`), as notificações de aprovação pendente (`entityId: ${taskId}_awaiting`) são automaticamente apagadas.
- **Indicadores Visuais de Tarefas Aguardando Aprovação:**
  - Na aba "Minhas Solicitações" em `Tasks.tsx`, exibe um badge em destaque com contagem pulsante quando houver tarefas no status `AWAITING_CONFIRMATION`.
  - Na tabela `RequestedTasksTable.tsx`, linhas com aprovação pendente recebem realce visual (borda lateral âmbar e tonalidade de fundo sutil), badge *"Aprovação Pendente"* pulsante e um botão direto de ação rápida *"Aprovar"* na coluna de ações para confirmação em 1 clique.
  - No menu lateral (`Sidebar.tsx`), o contador de "Tarefas" engloba as aprovações pendentes do solicitante e adota coloração âmbar pulsante quando há aprovações aguardando ação.
- **Manutenção de Foco nos Recados (`Messages.tsx`):**
  - O campo de texto `<Textarea />` nunca é desabilitado durante o envio da mutação, prevenindo que o navegador remova o foco (`blur`). O foco é explicitamente restaurado via `ref.focus()` após o envio com `Enter` e no `onSettled`, permitindo o envio contínuo e rápido de mensagens consecutivas.

### 11. Padronização de Cache Atômico (TanStack Query) e Download com Nome Original
- **Eliminação da Dependência de F5 em Arquivos, Ferramentas e Links Úteis:**
  - Telas como `Files.tsx`, `Tools.tsx` e `Links.tsx` foram padronizadas com chaves de query estáticas (`['shared-files']`, `['internal-tools']`, `['quick-links']`).
  - Anteriormente, parâmetros dinâmicos de filtro (busca, categoria, favoritos) embutidos no `queryKey` geravam fragmentação no cache, impedindo que mutações atômicas atualizassem a listagem ativa.
  - Com a filtragem transferida para memória no cliente (`useMemo`), qualquer adição, atualização ou exclusão via `atomicCache` (`addItem`, `updateItem`, `removeItem`) é refletida no exato milissegundo em que ocorre, eliminando totalmente a necessidade de F5 para visualizar itens cadastrados.
- **Inclusão Consistente de Relações nos Controllers:**
  - As operações de criação, atualização e alternância de favoritos em `toolController.ts`, `fileController.ts` e `linkController.ts` passam a incluir explicitamente `{ category: true }` (e `{ uploadedBy: true }` nos arquivos), garantindo que os objetos retornados para a UI contenham todos os metadados necessários para renderização instantânea de badges e categorias.
- **Preservação de Nomes Originais nos Downloads (Cross-Origin Blob Handling):**
  - Sob a especificação WHATWG/HTML5, navegadores modernos ignoram a propriedade `<a download="...">` quando a URL de download pertence a outra origem/porta (ex: Frontend em `:5173` e Backend em `:3000`), fazendo com que o download assumisse o nome do arquivo no disco (`file-1727...`).
  - Implementado o helper utilitário centralizado `downloadFile(fileUrl, fileName)` em `Frontend/src/lib/utils.ts`, que busca o arquivo via `fetch(fullUrl)` -> `blob()` -> `window.URL.createObjectURL(blob)`, fornecendo uma URL na mesma origem da página e garantindo que o atributo de download com o nome original seja 100% respeitado pelo navegador.
  - Fallback defensivo com URL parametrizada `?download=true&filename=...`, com o middleware estático do Express em `Backend/src/server.ts` configurado com sanitização segura de aspas e formatação de cabeçalho padrão RFC 6266 (`Content-Disposition: attachment; filename="${safeName}"; filename*=UTF-8''${encodedName}`).

### 12. Padronização Estática do Título da Aba e Favicon
- **Título Estático da Aplicação (`<title>`):**
  - O título da aba é fixo e estático como `'Sistema de Controle TI'` definido em `Frontend/index.html`.
  - Nenhuma rotina do React altera dinamicamente o `document.title`, garantindo consistência e estabilidade visual na aba.
- **Favicon Estático na Pasta Public:**
  - O favicon é hospedado estaticamente em `Frontend/public/` (local oficial e padrão do Vite para assets servidos na raiz), apontando para `/favicon-ti.svg` com fallback para `/favicon.ico`.
  - As configurações de identidade (`SettingsContext.tsx` e `IdentitySettings.tsx`) continuam gerindo os nomes e logos corporativos internos (cabeçalho, tela de login, relatórios), sem interferir nos metadados estáticos do navegador.

### 13. Guarda Permanente e Gestão de Termos de Responsabilidade Assinados
- **Armazenamento e Auditoria de Documentos Assinados:**
  - O modelo `ResponsibilityTerm` passa a armazenar o comprovante formal assinado pelo colaborador através dos campos: `signedFileUrl` (salvo em disco em `uploads/terms/`), `signedFileName` (nome original), `signedFileSize`, `signedMimeType`, `signedUploadedAt`, `signedNotes` e `signedUploadedById` com relação direta ao usuário/técnico em `User.signedTermsUploaded`.
  - O upload valida rigorosamente tipos MIME permitidos (`application/pdf`, `image/jpeg`, `image/png`, `image/webp`) e o limite configurado pela política do sistema (`UPLOAD_LIMIT_MB`).
  - Ao substituir ou excluir um termo, o arquivo físico antigo é removido defensivamente do disco (`fs.unlinkSync`), evitando acúmulo de arquivos órfãos no servidor.
- **Experiência Visual e Rastreabilidade Operacional (`TermsTab.tsx`):**
  - **Status Duplo:** Cada linha da tabela de termos exibe de forma clara e independente o status do patrimônio (*Ativo / Em Posse* vs *Devolvido*) e o status do comprovante formal (*Assinado & Anexado* com badge esmeralda vs *Pendente* com badge âmbar).
  - **Metadados de Auditoria:** O badge de termo assinado exibe data, hora e o nome do técnico responsável pelo anexo para fins de auditoria interna.
  - **Filtro Rápido:** Adicionado filtro dropdown por situação da assinatura (*Todas Assinaturas*, *Assinado / Anexado*, *Pendente de Anexo*), permitindo aos gestores e técnicos auditar e localizar rapidamente termos que ainda não retornaram assinados.
  - **Ações Contextuais:** Botão destacado *"Anexar Assinado"* para termos pendentes; botões *"Ver Assinado"* (download instantâneo com nome original limpo via `downloadFile`), *"Substituir"* e *"Excluir Anexo"* com diálogo de confirmação seguro para termos já assinados.

### 14. Gestão Estratégica de Contratos de TI, Normalização Financeira e Trilha de Auditoria
- **Objetivo do Módulo:**
  - Centralizar a gestão de fornecedores, documentos contratuais digitalizados, periodicidades de pagamento e controle orçamentário dos custos de TI.
- **Modelagem Relacional e Preservação de Auditoria (`Contract` & `AuditLog`):**
  - Modelos Prisma `Contract` e `AuditLog`.
  - A relação `AuditLog.contract` foi estruturada estritamente com `onDelete: SetNull`. Dessa forma, mesmo que um contrato venha a ser excluído do sistema, a trilha de auditoria completa daquela exclusão (com todos os dados do contrato serializados no campo `details`) é preservada permanentemente no banco de dados para conformidade e segurança da informação.
  - Ações registradas no banco: `CREATE`, `UPDATE`, `DELETE` e `DOWNLOAD`, capturando `userId`, `ipAddress` (IPv4/IPv6 do cliente), data/hora e o diferencial de dados alterados.
  - **Confidencialidade da Auditoria (Exclusiva no Banco):** Conforme diretriz de negócio, os registros de auditoria são mantidos de forma estritamente interna no banco de dados PostgreSQL. Não há telas, botões ou modais de logs na interface visual do sistema, preservando a discrição e a segurança da trilha de conformidade corporativa.
- **Normalização Matemática de Custos (Mensal ↔ Anual):**
  - Contratos cadastrados com periodicidade Anual (`YEARLY`) calculam automaticamente `monthlyAmount = amount / 12` e `yearlyAmount = amount`.
  - Contratos cadastrados com periodicidade Mensal (`MONTHLY`) calculam automaticamente `monthlyAmount = amount` e `yearlyAmount = amount * 12`.
  - No formulário (`ContractModal.tsx`), um banner de conversão reativo calcula instantaneamente a equivalência mensal e anual conforme o usuário digita o valor e alterna a periodicidade.
  - Nos cards de KPI do módulo (`Contracts.tsx`), o somatório de custo mensal e custo anual reflete de forma fidedigna e sem arredondamentos distorcidos a carga orçamentária de todos os contratos com status vigente.
- **Integração com Dashboard Principal:**
  - O endpoint `GET /api/dashboard/stats` contabiliza contratos em vigência ativa (`status: 'ACTIVE'` e `endDate >= hoje` ou nulo), retornando o contador `contractsCount`.
  - O componente `StatsCards.tsx` exibe o card interativo "Contratos", com navegação direta para `/contratos`, visível condicionalmente para usuários com permissão de visualização.
- **Controle Rigoroso de Permissões (RBAC):**
  - Recurso `'contracts'` integrado à matriz RBAC com ações `'view'`, `'create'`, `'edit'` e `'delete'`.
  - Por padrão de segurança (least privilege), o acesso é restrito e concedido por padrão apenas a Administradores e Supervisores de TI, devendo outros perfis (Assistente, Auxiliar, Estagiário, Aprendiz) serem configurados expressamente pelo gestor nas Configurações de Acesso caso necessário.
  - Rotas backend protegidas com `requireAuth` e `requirePermission('contracts', ...)`.
  - Rotas frontend protegidas com `<ProtectedRoute resource="contracts">` e renderização condicional dos botões de ação e do menu lateral na Sidebar.
- **Armazenamento Seguro de Anexos:**
  - Upload armazenado em disco em `uploads/contracts/` utilizando `contractUpload.single('file')`.
  - Suporte a extensões corporativas (`.pdf`, `.docx`, `.xlsx`, imagens) com limite dinâmico de tamanho validado pela configuração `UPLOAD_LIMIT_MB`.
  - Download através do utilitário `downloadFile` (Blob cross-origin com nome original preservado) acompanhado de registro de auditoria automática no banco de dados.

### 15. Purificação do Seed de Produção e Zeramento de Dados Mockados
- **Escopo e Diretriz de Negócio:**
  - O sistema foi preparado para implantação limpa e operação real de produção.
  - O arquivo `Backend/prisma/seed.ts` foi completamente despojado de qualquer dado mockado ou de teste. Ao rodar `prisma db seed`, são inseridas estritamente as diretrizes fundamentais do sistema: a matriz RBAC base (`RBAC_MATRIX`), nome da empresa (`COMPANY_NAME`), tamanho mínimo de senhas e limites de upload em megabytes.
  - Foram removidas do seed todas as criações prévias de filiais fictícias, categorias de inventário de exemplo, links mockados (Zabbix, GLPI, Proxmox, etc.), ferramentas simuladas (AnyDesk, PuTTY, Wireshark, etc.), categorias da base de conhecimento e prioridades duplicadas de tarefas e avisos.
- **Higienização do Banco de Dados Atual:**
  - O banco de dados PostgreSQL foi limpo de forma cirúrgica: os registros de teste criados pelo seed foram excluídos, enquanto todos os cadastros legítimos realizados manualmente pelo usuário (ex: Filial "Filial 7 Matriz", categoria "Cabos" do inventário, ferramenta "teste" com categoria "Redes") foram rigorosamente preservados.
  - Vínculos e chaves estrangeiras que apontavam para filiais mockadas foram reatribuídos para as filiais reais do usuário, assegurando a integridade relacional absoluta.
  - As tabelas de prioridades de tarefas (`TaskPrioritySla`) e de avisos (`NoticePriority`) foram 100% zeradas conforme solicitado, permitindo que a equipe cadastre as prioridades e SLAs que atendam às necessidades reais da operação.

### 16. Estabilidade de Layout, Imutabilidade Vertical e Proporções do Dashboard
- **Problema Identificado:**
  - Quando o usuário abria o DevTools (F12) acoplado na parte inferior do navegador, o uso de `xl:h-full` ou cálculos baseados na altura da janela fazia com que o dashboard se comportasse como uma sanfona (diminuindo de tamanho para se ajustar à nova janela).
  - Além disso, a largura total dos cards de métricas gerava um espaço em branco ocioso desnecessário entre o texto e o ícone, e o dashboard precisava de centralização e ajuste de altura para preencher o monitor sem ativar a barra de rolagem vertical em tela cheia.
- **Solução Arquitetural Definitiva:**
  - **Centralização Lateral:** Container do Dashboard envolvido em `max-w-[1420px] 2xl:max-w-[1480px] mx-auto` com `pb-2`, achatando as laterais e conferindo um alinhamento perfeitamente centralizado e enquadrado no monitor.
  - **Diminuição Horizontal dos Cards de Métricas (Remoção do Vazio Interno):**
    - A coluna de métricas adota largura compacta de `185px` (`xl:grid-cols-[minmax(0,1fr)_370px_185px]`), eliminando completamente o vazio horizontal ocioso entre título/número e o ícone.
  - **Altura Calibrada sem Rolagem (`690px`):**
    - **Coluna Esquerda (Avisos):** Altura fixa de `690px` em `NoticeBoard.tsx`.
    - **Coluna Central (Recursos + Recados):** Totaliza `690px` (`QuickResources` com `416px` + `gap-6` de `24px` + `QuickMessage` com `250px`).
    - **Coluna Direita (Métricas):** Os 5 cards de estatísticas possuem altura calibrada de `128px` cada, separados por `gap-3` (12px), totalizando `688px` (~`690px`).
    - O conjunto preenche o monitor de ponta a ponta sem ativar o scroll vertical nativo em tela cheia desktop.
  - **Imutabilidade Visual ao Abrir o F12:**
    - Ao abrir ou fechar o F12, os componentes **NÃO diminuem absolutamente nada**. Permanecem 100% estáticos e idênticos, e qualquer redução de tela por DevTools é atendida pela rolagem vertical suave do navegador em `<main>`.

### 17. Estabilidade e Imutabilidade Vertical nas Telas de Recados e Tarefas (Kanban)
- **Problema Identificado:**
  - Nas telas de Recados (`/recados`) e Demandas/Tarefas (`/tarefas`), o layout ainda utilizava classes dependentes da altura dinâmica da janela (`h-full`, `min-h-0` e `h-[calc(100vh-280px)]`).
  - Ao abrir o DevTools (F12) acoplado na parte inferior, o viewport diminuía e os painéis (lista de contatos, histórico de chat e colunas do Kanban) encolhiam e ficavam espremidos/pressionados verticalmente.
- **Solução Arquitetural Definitiva:**
  - **Recados (`Frontend/src/pages/Messages.tsx`):**
    - Remoção do `h-full` do container raiz, aplicando `space-y-6 flex flex-col w-full pb-2`.
    - Altura fixa e estável de `h-[690px]` no grid e nos cards de Contatos e Chat, em perfeita harmonia com o padrão da Dashboard.
    - Cabeçalhos e barras de input configurados com `shrink-0` e histórico com `flex-1 overflow-y-auto min-h-[220px]`.
  - **Tarefas / Quadro Kanban (`Frontend/src/pages/Tasks.tsx`, `KanbanBoard.tsx`, `KanbanColumn.tsx`):**
    - Remoção do `h-full` e `min-h-0` no container da página e no componente `Tabs`.
    - `KanbanBoard.tsx` agora utiliza altura fixa e estável `h-[670px]` (ao invés de `calc(100vh - 280px)`), garantindo que as colunas do Kanban mantenham o espaço confortável para os cards de demandas.
    - `KanbanColumn.tsx` fixado em `h-full` com cabeçalho `shrink-0`.
  - **Resultado:**
### 18. Notificações Nativas do Navegador (Web Notifications API)
- **Escopo e Necessidade:**
  - Permitir que os usuários recebam alertas nativos no desktop/sistema operacional sempre que chegar um novo recado/mensagem ou notificação importante, mesmo quando o SCTI estiver em segundo plano ou com a aba minimizada.
- **Implementação Arquitetural:**
  - Utilitário dedicado `Frontend/src/lib/browserNotifications.ts` encapsulando `window.Notification`, verificação de suporte, solicitação de permissão (`requestNotificationPermission`), persistência no `localStorage` (`scti_browser_notification_prefs_v1`) e síntese sonora moderna via Web Audio API (`AudioContext`).
  - Painel de controle visual `<NotificationSettings />` com badge de status da permissão (Concedida, Aguardando, Bloqueado), switch geral de ativação, switches granulares (Recados, Demandas, Comunicados, Som) e botão de teste imediato com feedback sonoro e visual.
  - Acessível em **Configurações Gerais (`/configuracoes` -> Aba Geral)** abaixo dos dados de identidade, removido da tela de Meu Perfil para simplificação e foco.
  - **Prompt Inicial no Dashboard:** Componente `<NotificationPromptBanner />` exibe um convite conciso com botões "Ativar" e "Agora não". Caso o usuário opte por "Agora não", o banner é substituído por uma notificação com temporizador regressivo de 5 segundos que fecha automaticamente, informando que a ativação ainda pode ser feita pela aba Geral de Configurações.
  - Disparo em tempo real integrado no `NotificationContext.tsx` via WebSockets (`newMessage` e `new_notification`), abrindo a conversa do remetente ao clicar no balão nativo.
  - **Compatibilidade e Ícone Padrão:** O Windows Toast e o Firefox exigem formato rasterizado e rejeitam SVGs. Foi padronizado o uso de `sys-icon.png` (`Frontend/public/sys-icon.png`) com URL absoluta (`window.location.origin + '/sys-icon.png'`), remoção da flag `silent: true` para garantir que o banner visual do sistema operacional salte na tela, e tags com timestamp dinâmico para evitar supressão de mensagens consecutivas.

### 19. Infraestrutura, Limite de Uploads (IIS) e Gestão de Logs (PM2)
- **Limite de Uploads no IIS (500 MB):**
  - O código do SCTI (`Backend/src/middlewares/uploadMiddleware.ts`) obtém o limite dinamicamente do banco de dados (`UPLOAD_LIMIT_MB`).
  - No Windows Server com IIS atuando como Proxy Reverso, o módulo nativo de *Request Filtering* (`maxAllowedContentLength`) bloqueia por padrão requisições maiores que ~30 MB.
  - Para o limite de 500 MB, a tag `<requestLimits maxAllowedContentLength="524288000" />` (500 * 1024 * 1024 bytes) deve constar no `web.config`.
  - Nas configurações do sistema na interface do SCTI (`/configuracoes`), o valor é informado diretamente em MB (`500`).
- **Mitigação de Acúmulo de Logs (`SCTI-Backend-out-0.log`):**
  - O middleware de log `morgan` em `Backend/src/server.ts` foi configurado para ignorar requisições de sucesso (`skip: (req, res) => res.statusCode < 400`) quando em ambiente de produção (`NODE_ENV === 'production'`), eliminando o registro contínuo de polling e heartbeats.
  - No script de instalação de serviço `Backend/install-service.bat`, adicionada a instalação e configuração do módulo oficial `pm2-logrotate` com tamanho máximo de 10 MB por arquivo (`max_size: 10M`), retenção dos últimos 5 arquivos (`retain: 5`) e compactação gzip (`compress: true`).


### 20. Sincronização Automática de Schema em Produção (Auto-Healing DDL) e Proxy Reverso (IIS / Rate Limit)
- **Diagnóstico de Produção (`logs/SCTI-Backend-error-0*.log`):**
  1. **Tabelas e Colunas Ausentes em Produção (`P2021` e `P2022`):** As evoluções das Fases 5, 6 e 7 (`Contract`, `AuditLog`, `ResponsibilityTerm`, `InventoryAllocation`, `InventoryTransaction` e coluna `Notebook.type`) não possuíam arquivo de migração correspondente na pasta `Backend/prisma/migrations/` (cuja última migração datava de 20/08). Ao implantar em produção via `prisma migrate deploy` ou atualizar o build sem `db push`, o banco de produção ficava defasado e gerava erros 500 em `/api/dashboard/stats`, `/api/contracts`, `/api/terms`, `/api/mobiles`, `/api/collectors` e `/api/notebooks`.
  2. **Validação de Cabeçalho `X-Forwarded-For` no `express-rate-limit` (`ERR_ERL_UNEXPECTED_X_FORWARDED_FOR`):** Como a aplicação em produção opera atrás do IIS atuando como Proxy Reverso (que injeta `X-Forwarded-For`), o Express com `trust proxy = false` (padrão) disparava `ValidationError` no `express-rate-limit` a cada tentativa de login.
- **Soluções Implementadas:**
  - **Migração Oficial Idempotente:** Criada a migração `Backend/prisma/migrations/20261104000000_sync_production_schema/migration.sql` utilizando bloco PL/pgSQL `DO $scti_sync$ ... END $scti_sync$;` 100% idempotente (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, checagem em `pg_constraint` e tratamento de `duplicate_object` em Enums).
  - **Auto-Sincronização no Startup (`Backend/src/lib/dbInit.ts`):** Ao iniciar o servidor (`Backend/src/server.ts`), a função `ensureDatabaseSchema(prisma)` executa automaticamente o bloco DDL idempotente antes de abrir a porta HTTP. Assim, basta atualizar a build e reiniciar o serviço PM2 em produção para que qualquer tabela ou coluna faltante seja criada instantaneamente sem perda de dados.
  - **Configuração de Proxy Reverso e Rate Limit:** Adicionado `app.set('trust proxy', 1)` em `Backend/src/server.ts` e configurado `validate: { xForwardedForHeader: false, trustProxy: false }` no `loginLimiter` em `Backend/src/routes/authRoutes.ts`.
  - **Resiliência no Dashboard (`DashboardController.ts`):** Cada contador do `Promise.all` em `getStats` possui fallback individual (`.catch(() => 0)`), impedindo que falhas isoladas derrubem o carregamento dos demais indicadores do painel principal.


### 21. Redesign Completo de Interface (Design System `accent-ladder` / `design-taste-frontend`)
- **Direção de Arte e Arquitetura Visual:**
  - Adotada a direção **`accent-ladder`** (`kind: smb-admin`, registrada em `.taste-skill/direction.json`) para todas as telas da aplicação, seguindo as diretrizes anti-slop da skill `design-taste-frontend`.
  - **Cores Primárias Obrigatórias Preservadas:**
    - Modo Claro (Light Mode): `--color-primary: #2F2B8C`
    - Modo Escuro (Dark Mode): `--color-primary: #10b981` (ajustado de `#047857` para acessibilidade e alto contraste)
  - **Tokens de Superfície e Contraste (`Frontend/src/index.css`):**
    - Fundo principal (`background`): `#f8f9fb` (Light) / `#090d16` (Dark).
    - Superfície de cards/painéis (`card`): `#ffffff` (Light) / `#111827` (Dark) com bordas estruturais de `1px solid` (`#e2e8f0` Light / `#1f2937` Dark), sem sombras em repouso (`shadow-none`) e sem blobs decorativos ou gradientes.
    - Texto secundário (`muted-foreground`): `#475569` (Light) e `#94a3b8` (Dark), garantindo contraste WCAG AA ($\ge 4.5:1$).
  - **Tipografia, Tabelas e KPIs:**
    - Títulos de página padronizados em `text-2xl font-semibold tracking-tight text-foreground` (`24px`) e subtítulos em `text-sm text-muted-foreground mt-1`.
    - Eliminadas micro-labels em caixa alta com espaçamento expandido (`uppercase tracking-wider`), substituídas por *sentence case* (`text-xs font-medium text-muted-foreground`).
    - Aplicado `font-variant-numeric: tabular-nums` (`tabular-nums`) em todos os KPIs, contadores, badges numéricos, valores financeiros e células de tabelas.
    - Mantido o formato em blocos/cards nas páginas `/ferramentas`, `/arquivos`, `/links` e `/conhecimento`, e preservada a estabilidade vertical (`690px` / `670px`) no Dashboard, Recados e Kanban de Demandas.

### 22. Centralização de Layout e Gestão Dinâmica de Categorias de Contratos
- **Centralização Responsiva (Dashboard e Recados):**
  - `<main>` em `AppLayout.tsx` preservado como container de bloco puro (`flex-1 overflow-y-auto p-4 md:p-6 lg:p-8`), garantindo que nenhuma página com `mx-auto` sofra colapso de largura cruzada no Flexbox (`fit-content`).
  - `Dashboard.tsx` e `Messages.tsx` utilizam `min-h-[calc(100vh-120px)] w-full flex flex-col` diretamente em seus nós raízes.
  - Títulos de página ("Dashboard" e "Recados") permanecem fixados no topo esquerdo (`shrink-0 mb-4`).
  - Blocos de conteúdo (Avisos/Recursos/Métricas e Contatos/Chat) envolvidos em `flex-1 flex flex-col justify-center my-auto w-full`, centralizados horizontalmente (`max-w-[1420px] 2xl:max-w-[1480px] mx-auto`) e verticalmente no espaço livre entre o título e a base da janela, sem quebra de rolagem em viewports reduzidos.
- **Categorias Dinâmicas de Contratos (`ContractCategory`):**
  - Model `ContractCategory` adicionado ao Prisma com migration SQL idempotente (`20261105000000_add_contract_categories`).
  - Endpoints REST em `/contract-categories` (CRUD completo com RBAC `base_categories`) e em `/contracts/categories` (com RBAC `contracts`).
  - Cadastros Base em Configurações (`BaseRegisters.tsx`) exibe a tabela de "Categorias de Contratos" com sincronização atômica de cache.
  - No `ContractModal.tsx`, as categorias são consumidas dinamicamente; caso não haja nenhuma cadastrada, o campo adota por padrão um `Input` para cadastro imediato; havendo categorias, exibe `Select` com botão de alternância "Criar Nova" / "Selecionar Existente", criando a categoria automaticamente no salvamento.
- **Formulário de Contrato (Período e Observações):**
  - Asterisco de campo obrigatório (`*`) movido para o cabeçalho "Período de Vigência *", removido de "Data de Início".
  - Grade 1x3 (`grid-cols-1 sm:grid-cols-3 gap-4 items-end`) nivelando "Data de Início", "Data de Término" e o seletor "Tempo indeterminado" na mesma linha horizontal.
  - Textarea de "Observações / Cláusulas Chave" calibrado com `min-h-[38px] h-[38px] resize-y py-2 text-sm` para nivelar perfeitamente com o seletor "Situação Cadastral" quando vazio.

### 23. Refinamento de Bordas e Contraste Tátil (1.5px e Tons Escurecidos)
- **Propósito:** Atender solicitação de identidade visual com bordas mais definidas, táteis e visíveis em todos os componentes da interface sem quebras estruturais.
- **Espessura de Borda (1.5px):**
  - Configurado `--default-border-width: 1.5px;` nativo em `@theme` no Tailwind CSS v4 (`Frontend/src/index.css`), compilando todas as classes utilitárias de borda (`border`, `border-t`, `border-b`, `border-l`, `border-r`, `border-x`, `border-y`) na ordem correta de especificidade e cascade, sem conflitos com `border-0`/`border-r-0` nem vazamentos em seletores `divide-y`/`divide-x`.
- **Cores e Contraste:**
  - Light Mode (:root): `--color-border` escurecido de `#e2e8f0` para `#cbd5e1`; `--color-input` escurecido de `#cbd5e1` para `#94a3b8`.
  - Dark Mode (.dark): `--color-border` calibrado de `#1f2937` para `#374151`; `--color-input` calibrado de `#334155` para `#475569`.

### 24. Refinamento de Contraste no Modo Escuro e Ícones de Alternância de Tema
- **Contraste Verde no Modo Escuro (`Frontend/src/index.css`):**
  - `--color-primary` no `.dark` atualizado de `#047857` (emerald-700, contraste ~2.2:1) para `#10b981` (emerald-500, contraste > 5.8:1 contra fundos `#111827` / `#090d16`), tornando abas ativas, botões primários, ícones e badges destacados e legíveis.
  - `--color-primary-hover` no `.dark` definido como `#059669`.
  - `--color-success` no `.dark` atualizado para `#10b981`.
- **Célula "Atenção e Vencimento" em `/contratos` (`Frontend/src/pages/Contracts.tsx`):**
  - Fundo atualizado para `attentionCount > 0 && "bg-amber-500/10 dark:bg-amber-500/20"`, substituindo a opacidade imperceptível de 3% (`bg-amber-500/[0.03]`).
  - Textos secundários da célula calibrados com `cn("...", attentionCount > 0 ? "text-amber-800/80 dark:text-amber-300/80" : "text-muted-foreground")` para harmonização cromática com o badge de alerta.
- **Botão de Alternância de Tema (`Frontend/src/components/layout/Header.tsx`):**
  - Ícones invertidos conforme convenção intuitiva de destino do usuário:
    - Modo claro: exibe ícone de Lua (`Moon`) para indicar a ação de mudar para o modo escuro (`title="Mudar para modo escuro"`).
    - Modo escuro: exibe ícone de Sol (`Sun`) para indicar a ação de mudar para o modo claro (`title="Mudar para modo claro"`).

### 25. Isolamento Semântico da Sidebar e Preservação de Botões Primários com Texto Branco
- **Diretriz de Design Refinada com o Product Owner:**
  - A barra lateral de navegação (Sidebar) mantém a cor verde corporativa profunda original (`#047857`) no modo escuro, isolada do restante do tema.
  - Os botões primários de ação ("Novo...", "Salvar", "Confirmar"), abas ativas e badges adotam a cor primária vibrante `--color-primary: #10b981` (hover `#059669`) no modo escuro.
  - O texto dos botões permanece branco puro (`--color-primary-foreground: #ffffff`), preferência confirmada pelo PO, com reforço tipográfico `font-semibold` para solidez e nitidez visual sobre o fundo verde.
- **Tokens Semânticos Dedicados (`Frontend/src/index.css`):**
  - **Sidebar (`--color-sidebar`):**
    - Modo Claro (Light Mode): `--color-sidebar: #2F2B8C;` / `--color-sidebar-border: #252273;` / `--color-sidebar-foreground: #ffffff;`
    - Modo Escuro (Dark Mode): `--color-sidebar: #047857;` / `--color-sidebar-border: #065f46;` / `--color-sidebar-foreground: #ffffff;`
  - **Texto Primário dos Botões (`--color-primary-foreground`):**
    - Modo Claro (Light Mode): `--color-primary-foreground: #ffffff;`
    - Modo Escuro (Dark Mode): `--color-primary-foreground: #ffffff;`
- **Componentes (`Frontend/src/components/layout/Sidebar.tsx` e `button.tsx`):**
  - O container da barra lateral utiliza `bg-sidebar border-r border-sidebar-border` e `ring-sidebar`.
  - A variante `default` em `buttonVariants` adota `"bg-primary text-primary-foreground hover:bg-primary-hover font-semibold"`, maximizando a legibilidade das letras brancas no botão primário.
- **Higienização de Rótulos de Modais:**
  - Removidas aspas simples literais (`'Salvar'`) dos botões de submissão nas páginas `/ips`, `/avisos`, `/senhas` e `/wifi`, restaurando o rótulo puro `Salvar`.


### 26. Unificação Estrutural de Inventário e Controle de Dispositivos
- **Problema Resolvido:** Eliminação de 3 silos isolados (`MobileDevice`, `Notebook`, `DataCollector`) e da frágil integração de categorias em Configurações. Todos os dispositivos agora seguem a trilha canônica de ativo: `InventoryItem` -> `InventoryAllocation` -> `ResponsibilityTerm`.
- **Banco de Dados e Backend:**
  - `InventoryAllocation` expandido com campos tipados: `allocationType` (`CELULAR_TABLET`, `NOTEBOOK_DESKTOP`, `COLETOR`, `OUTROS`), `rca`, `phoneNumber`, `deviceEmail`, `devicePassword` (criptografado em AES-256-CBC) e `remoteUser`.
  - `ResponsibilityTerm` expandido com `quantity` (Int @default(1)) e vínculo direto `allocationId`.
  - Remoção completa dos modelos e rotas legadas de `MobileDevice`, `Notebook` e `DataCollector`.
  - Sincronização atômica em cascata: exclusão de termo estorna estoque e remove alocação; devolução parcial/total unificada via `ReturnAllocationModal`; conclusão de termo vinculada à liquidação total da quantidade entregue.
- **Frontend e Interface:**
  - `Sidebar.tsx`: menu "Controle" extinto. "Inventário" promovido a item de primeiro nível na raiz.
  - `QuickResources.tsx`: aba "Controle" removida; "Infraestrutura" e "Biblioteca" alinhadas em grade simétrica 1x2 (50% cada).
  - `Settings.tsx` & `PermissionMatrix.tsx`: aba de integração de inventário e permissões obsoletas (`devices`, `collectors`, `notebooks`, `inventory_integration`) expurgadas do RBAC.
  - `QuickAddModal.tsx`: seletor de 4 tipos de alocação com campos dinâmicos, remoção de dados redundantes no termo e toggle de visualização de senha.
  - `Inventory.tsx`: "Novo Item" restrito a "Disponível" e "Com Avaria" (proibido cadastrar direto como "Em Uso"). Botão global de exportar realocado para a toolbar de "Estoque Geral".
  - `AllocationsTable.tsx` & `TermsTab.tsx`: filtros de dispositivo/categoria, exportação em Excel/PDF integrada ao `ExportReportModal`, modal de detalhes completo e devolução unificada.


### 27. Refinamentos Visuais e Operacionais em Termos e Saídas
- **Padronização de Quantidade:**
  - Aba de Termos de Posse (`TermsTab.tsx`) exibe quantidade no formato conciso `(pendente)/(total) un` (ex: `3/3 un`, `1/3 un`, `0/3 un`).
  - Geração de PDF do Termo (`reportService.ts`) inclui o campo de especificação técnica "Quantidade" com o mesmo formato.
- **Higienização de Filial:**
  - Removido mock `Geral / Sem Filial` (`value="none"`) em `QuickAddModal.tsx`. Filial passa a ser estritamente obrigatória ao dar saída com custódia (`isTransfer`).
  - `inventoryController.ts` busca termo com include de `branch` e `technician`.
  - Fallback do gerador de PDF atualizado para `term.branch?.name || term.allocation?.branch?.name || "Não informado"` (zero "Geral").
- **Ações e Coerência Visual:**
  - Botão "Detalhes" removido de `AllocationsTable.tsx` (clique direto na linha já abre o modal).
  - Botões de ação em `AllocationsTable.tsx` e `TermsTab.tsx` unificados como botões de ícone `ghost` (`h-8 w-8 text-muted-foreground hover:text-primary`):
    - Termo: `<FileText className="w-4 h-4" />` (folha).
    - Devolução: `<RotateCcw className="w-4 h-4" />` (seta em loop).
    - Upload de termo assinado: `<UploadCloud className="w-4 h-4" />`.
  - Botão de devolução em `TermsTab.tsx` realocado para a barra de ações inline ao lado de upload do termo.
- **Filtros Avançados:**
  - Em `AllocationsTable.tsx` e `TermsTab.tsx`, seletores avançados ficam colapsados por padrão (`showAdvancedFilters: false`), expandindo sob demanda via botão "Filtros Avançados" com ícone `Filter`, idêntico ao padrão da aba de Estoque Geral.

### 28. Cópia Universal Resiliente e Refinamento de Tabelas de Senhas e Termos
- **Cópia Universal no Frontend (`Frontend/src/lib/clipboard.ts`):**
  - **Problema:** Em ambientes corporativos acessados via HTTP ou intranet legada, a API nativa `navigator.clipboard` é `undefined` devido à exigência de contexto seguro (HTTPS).
  - **Solução:** Utilitário global `copyToClipboard(text)` que detecta contexto seguro e utiliza `navigator.clipboard.writeText`, com fallback transparente para textarea temporário oculto (`document.execCommand('copy')`) blindado com bloco `finally` para remoção determinística do DOM (zero memory leak e proteção XSS).
  - **Varredura Completa:** Substituição de chamadas diretas de `navigator.clipboard` por `copyToClipboard` em 11 componentes do sistema (`Passwords.tsx`, `IPs.tsx`, `Wifi.tsx`, `Network.tsx`, `Links.tsx`, `Knowledge.tsx`, `CustomCodeBlock.tsx`, `ShareModal.tsx`, `RequestDetailsModal.tsx`, `RequestedTasksTable.tsx`, `TaskDetailsModal.tsx`).
- **Página de Senhas (`Frontend/src/pages/Passwords.tsx`):**
  - Tabela reestruturada para 7 colunas: `Título` -> `Link` -> `Categoria` -> `Usuário` -> `Senha` -> `Anotações` -> `Ações`.
  - Coluna **Link**: Exibe URL externa formatada com normalização de protocolo, `target="_blank"`, `rel="noopener noreferrer"` e botão de cópia rápida.
  - Coluna **Usuário**: Posicionada à esquerda de Senha, com corte responsivo de texto e botão de cópia rápida.
  - Coluna **Senha**: Adicionado botão de cópia inline ao lado do toggle de visualização de senha (`Eye`/`EyeOff`).
  - Sincronização de estados vazios e carregamento com `colSpan={7}`.
- **Tabela de Termos de Posse (`Frontend/src/components/inventory/TermsTab.tsx`):**
  - Coluna **Código do Termo**: Tipografia compactada (`font-mono text-[11px] font-medium tracking-tight whitespace-nowrap`) para otimizar espaço horizontal da tabela.
  - Coluna **Colaborador**: Removidos CPF e Cargo da célula da tabela para reduzir densidade visual e ruído, mantendo apenas o nome do colaborador (dados completos continuam acessíveis no modal de detalhes do termo, respeitando a minimização de dados da LGPD).

### 29. Edição Completa de Alocações em "Saídas / Em Uso" com Sincronização em Termos e Relatórios
- **Desbloqueio de Edição para Dispositivos com Termo (`AllocationsTable.tsx`):**
  - **Problema:** A condição `!selectedAllocationForDetails.term && canEdit` impedia a exibição do botão "Editar Alocação" para qualquer saída vinculada a termo (todas as saídas de Celular/Tablet, Notebook/Desktop e Coletor). O botão aparecia exclusivamente quando a alocação era do tipo "Outros" sem termo.
  - **Solução:** Removida a restrição de termo (`canEdit`), permitindo editar alocações de qualquer tipo diretamente pela aba "Saídas / Em Uso".
- **Visualização e Edição de Dados dos Dispositivos:**
  - **Visualização (`openDetailsModal`):**
    - Celular / Tablet: adicionado IMEI / Nº de Série do termo.
    - Coletor: adicionado Nº de Série / Patrimônio do termo.
    - Notebook / PC: criado card dedicado com Nº de Série / Patrimônio, Valor Estimado e Condição de entrega.
  - **Edição (`handleSaveAllocationEdit`):** Permite alterar Destinatário, Filial, Tipo de Alocação, RCA, Linha/Chip, E-mail do Aparelho, Senha, Usuário Remoto, Observações e Nº de Série / IMEI / Patrimônio.
- **Sincronização Atômica Bidirecional no Backend (`inventoryController.ts` & `termController.ts`):**
  - Ao atualizar uma alocação com termo vinculado (`updateInventoryAllocation`), a transação do Prisma atualiza automaticamente no `ResponsibilityTerm`: `recipientName`, `branchId`, `chipNumber`, `deviceEmail`, `notes`, `serialOrImei`, `recipientCpf`, `recipientRole`, `recipientSector`, `recipientEmail`, `recipientPhone`, `deliveryCondition`, `expectedReturnDate`, `deviceValue` e `category`.
  - Ao atualizar um termo com alocação vinculada (`updateTerm`), a transação atualiza automaticamente no `InventoryAllocation`: `recipient`, `branchId`, `phoneNumber`, `deviceEmail` e `notes`.
- **Reflexo nos Relatórios e Termos Gerados (`reportService.ts`):**
  - **PDF do Termo (`generateResponsibilityTermPdf`):** Lê os dados sincronizados com fallback resiliente para a alocação vinculada (`recipientName || allocation.recipient`, `chipNumber || allocation.phoneNumber`, `deviceEmail || allocation.deviceEmail`, `notes || allocation.notes`).
  - **Relatório de Saídas e Custódia (`exportAllocationsReport` - PDF e Excel):** A coluna de detalhes/acessos inclui agora o Nº de Série / IMEI / Patrimônio para Celular/Tablet, Coletor e Notebook/PC, refletindo fielmente as edições realizadas.

### 30. Paginação Universal nas Tabelas do SCTI
- **Problema:** Nenhuma das páginas/tabelas do sistema possuía paginação padronizada (ou tinham paginação rudimentar isolada como em Tarefas), fazendo com que listas extensas aumentassem indefinidamente o DOM e prejudicassem a usabilidade e a performance.
- **Componente Reutilizável (`Frontend/src/components/common/DataTablePagination.tsx`):**
  - `<DataTablePagination>`: Exibe indicador de registros no padrão solicitado ("Mostrando X a Y de Z [itens]"), seletor de quantidade por página (10, 25, 50, 100), e navegação inteligente com Primeira, Anterior, páginas numeradas com elipses (`1, ..., 4, 5, 6, ..., 20`), Próxima e Última página.
  - Hook `usePagination<T>(items, defaultPageSize = 10)`: Gerencia corte de array no cliente, reset automático de página ao alterar filtros/tamanho e expõe `currentPage`, `pageSize`, `totalPages`, `totalItems`, `paginatedItems`, `onPageChange` e `onPageSizeChange`.
- **Implementação em Todas as Tabelas do Sistema (12 tabelas padronizadas):**
  1. `Passwords.tsx`: Paginação de credenciais com seletor e indicador "Mostrando X a Y de Z credenciais".
  2. `IPs.tsx`: Paginação de endereços IP ("X a Y de Z IPs").
  3. `Wifi.tsx`: Paginação de redes sem fio ("X a Y de Z redes Wi-Fi").
  4. `Network.tsx`: Paginação de recursos de rede ("X a Y de Z recursos").
  5. `Contracts.tsx`: Paginação de contratos ("X a Y de Z contratos").
  6. `Knowledge.tsx`: Paginação de artigos na base de conhecimento ("X a Y de Z artigos").
  7. `Users.tsx`: Paginação de colaboradores / usuários ("X a Y de Z usuários").
  8. `Inventory.tsx`: Paginação no Estoque Geral ("X a Y de Z itens").
  9. `AllocationsTable.tsx`: Paginação na aba "Saídas & Em Uso" ("X a Y de Z saídas").
  10. `TermsTab.tsx`: Paginação na aba "Termos de Posse" ("X a Y de Z termos").
  11. `RequestedTasksTable.tsx`: Substituição dos controles customizados pelo `DataTablePagination` ("X a Y de Z solicitações").
  12. `HistoryTasksTable.tsx`: Substituição dos controles legados pelo `DataTablePagination` ("X a Y de Z tarefas concluídas").

### 31. Visualizador Integrado de Documentos, PDFs e Imagens no SCTI
- **Problema:** Ao clicar em arquivos anexados ou gerar termos de responsabilidade e relatórios, o navegador forçava o download automático para o disco do usuário, lotando seu computador e impedindo uma visualização rápida e impressão direta na aplicação.
- **Componente Universal (`Frontend/src/components/common/FilePreviewModal.tsx`):**
  - Suporte completo a PDFs e Imagens (`png`, `jpg`, `jpeg`, `webp`, `gif`, `svg`).
  - Suporta tanto URLs remotas do servidor (`/uploads/...`) quanto URLs temporárias em memória (`blob:http...`) com descarte automático (`URL.revokeObjectURL`) no fechamento do modal para eliminação de vazamento de memória (zero memory leak).
  - **Ações Disponíveis na Toolbar:**
    - **Imprimir:** Impressão direta nativa via janela de impressão do navegador ou `iframe.contentWindow.print()` em PDFs e renderização otimizada para impressão em imagens.
    - **Baixar:** Download do documento original com preservação do nome de exibição.
    - **Controles de Imagem:** Zoom inteligente (+/-), indicador percentual e rotação 90°.
    - **Fechar:** Descarte seguro do modal e liberação dos recursos.
    - **Ajuste de Botão e Notificação:** Ocultado botão de fechar nativo do `DialogContent` (`hideCloseButton`), evitando duplicação visual do 'X' sobre o botão da toolbar; removido `toast.loading` desnecessário na geração de termos em memória (`TermsTab.tsx` e `AllocationsTable.tsx`), eliminando travamento de spinner infinito no Sonner.
- **Integração no Gerador de PDF (`Frontend/src/services/reportService.ts`):**
  - `generateResponsibilityTermPdf(term, { preview: true })`: Agora retorna `{ blob, blobUrl, filename }` sem acionar `doc.save(filename)`, permitindo pré-visualizar o termo antes ou em vez de baixar para o disco.
- **Integração nas Páginas e Módulos do Sistema:**
  1. `TermsTab.tsx`:
     - O botão de termo (folha) agora gera e abre o PDF em pré-visualização no modal interno com opções de Impressão e Download.
     - Ao clicar no badge "Assinado" ou no botão de termo assinado do modal de detalhes, abre o documento original assinado diretamente no visualizador integrado.
  2. `AllocationsTable.tsx`:
     - O botão de termo na tabela e o botão "Visualizar Termo" no modal de detalhes abrem o termo gerado dinamicamente no visualizador integrado.
  3. `Files.tsx` (Repositório de Arquivos):
     - Clicar no card de qualquer arquivo de formato PDF ou Imagem abre instantaneamente no visualizador integrado.
     - Ações no menu Dropdown e no modal de detalhes receberam o botão dedicado "Visualizar" além do "Baixar".
  4. `Contracts.tsx` & `ContractDetailsModal.tsx`:
     - Botão "Visualizar Documento" adicionado no menu Dropdown da tabela e no card de anexo do modal de detalhes.
  5. `TaskDetailsModal.tsx` & `RequestDetailsModal.tsx` (Tarefas e Solicitações):
     - Anexos em PDF e imagem agora são clicáveis e possuem botão de olho ("Visualizar") que abre no `FilePreviewModal`.
  6. `Notices.tsx` (Avisos):
     - Anexos do mural de avisos com formato PDF ou Imagem possuem pré-visualização integrada e clique direto no nome do anexo.
  7. `Messages.tsx` (Recados):
     - Unificação das pré-visualizações de imagens e adição de suporte a PDFs com o modal integrado.

### 32. Paginação nas Páginas em Grade (Links, Arquivos e Ferramentas)
- **Problema:** As páginas de Links Rápidos, Repositório de Arquivos e Ferramentas Internas utilizam layout de blocos em grade (grid responsivo de até 4 colunas) e não possuíam paginação, gerando rolagem excessiva ao cadastrar muitos registros.
- **Implementação com `DataTablePagination` e `usePagination`:**
  1. `Links.tsx` (Links Rápidos):
     - Aplicado `usePagination(filteredLinks, 12)` com seletor de quantidade `[12, 24, 48, 96]` por página (múltiplos simétricos da grade de 1, 2, 3 e 4 colunas).
     - Componente `<DataTablePagination itemLabel="links" />` inserido abaixo da grade com espaçamento vertical padronizado `space-y-4`.
  2. `Files.tsx` (Repositório de Arquivos):
     - Aplicado `usePagination(filteredFiles, 12)` com seletor `[12, 24, 48, 96]`.
     - Componente `<DataTablePagination itemLabel="arquivos" />` inserido abaixo da grade com espaçamento `space-y-4`.
  3. `Tools.tsx` (Ferramentas Internas):
     - Aplicado `usePagination(filteredTools, 12)` com seletor `[12, 24, 48, 96]`.
     - Componente `<DataTablePagination itemLabel="ferramentas" />` inserido abaixo da grade com espaçamento `space-y-4`.

### 33. Animações Fluidas e Abas Dinâmicas (AnimatedTabs & Sidebar)
- **Objetivo:** Modernizar a experiência visual e a interatividade da aplicação, introduzindo transições fluidas com interpolação de molas (`motion/react` com `layoutId`) na navegação lateral e nas abas de controle de módulos.
- **Componente Universal (`Frontend/src/components/ui/animated-tabs.tsx`):**
  - Implementado com suporte a três variantes:
    - `underline`: Indicador de linha inferior com a cor primária (`bg-primary`) para menus de topo e submódulos.
    - `pill`: Pílulas arredondadas flutuantes com fundo ativo (`bg-background shadow-xs`), ideais para filtros de categorias e seletores densos.
    - `segment`: Segmented control estilo iOS/macOS com transição suave entre opções (ex.: "Todos" vs "Fixados").
  - Suporta tamanhos `default` e `sm`, ícones (`icon`), contadores/badges contextuais (`badge`), customização com `tabClassName`, navegação completa por teclado (setas, Home, End) e acessibilidade com `useReducedMotion`.
  - Componente de demonstração interativa criado em `Frontend/src/components/ui/animated-tabs-demo.tsx`.
- **Menu Lateral (`Sidebar.tsx`):**
  - Adicionado indicador animado (`motion.span`) unificado sob `layoutId="sidebar-active-pill"` com física de mola (`type: 'spring', bounce: 0.08, duration: 0.25`), permitindo que a seleção deslize fluidamente entre seções de topo, submenus e perfil de usuário sem teleportes.
- **Módulos e Abas Integradas:**
  1. **Dashboard (`QuickResources.tsx`):** Abas "Infraestrutura" e "Biblioteca" com `variant="underline"` e `layoutId="quick-resources-tabs"`, sem espaçamento excedente ou scroll lateral horizontal.
  2. **Demandas e Tarefas (`Tasks.tsx`):** Abas "Meu Quadro", "Minhas Solicitações" (com badge de pendências) e "Histórico" com `variant="underline"` e `layoutId="tasks-nav-tabs"`, com contêiner estritamente livre de scroll horizontal (`overflow-x-hidden`).
  3. **Avisos (`Notices.tsx`):** Abas "Avisos Ativos" e "Meu Histórico" com `variant="underline"` e `layoutId="notices-tabs"`, livre de scroll horizontal.
  4. **Recados (`Messages.tsx`):** Seletor de filtro "Todos" e "Fixados" com `variant="segment"`, `size="sm"` e `layoutId="messages-filter-tabs"`, sem estourar limites nem gerar scroll lateral.
  5. **Inventário (`Inventory.tsx`):** Abas de navegação "Estoque Geral", "Saídas & Em Uso" e "Termos de Posse" com `variant="underline"` e `layoutId="inventory-nav-tabs"`, com `overflow-x-hidden`.
  6. **Configurações (`Settings.tsx`):** Abas "Geral", "Políticas", "Controle de Acessos", "Cadastros Base" e "Diagnóstico" com `variant="underline"` e `layoutId="settings-nav-tabs"`, com `overflow-x-hidden`.
  7. **Biblioteca (Filtros de Categoria):** Mantidos no padrão de botões e badges nativos originais a pedido do usuário.
- **Tabela de Saídas do Inventário (`AllocationsTable.tsx`):** Removidas as tags duplicadas de tipo de dispositivo (`[Outros]`, `[Celular / Tablet]`, etc.) abaixo do nome do item, exibindo unicamente a categoria original de forma limpa.

### 34. Visualização Integrada de PDFs em Modais de Exportação (Inventário e Contratos)
- **Problema:** Ao exportar dados em PDF a partir dos modais de exportação (Inventário Geral, Saídas & Em Uso, Termos de Posse e Contratos), o sistema acionava o download direto do arquivo para o disco com rótulo "PDF Executivo", impedindo a conferência imediata do relatório e duplicando downloads na máquina do usuário.
- **Mudanças de Interface e Rótulos:**
  - Modais `ExportReportModal.tsx` e `ExportContractsModal.tsx`:
    - O seletor de formato agora exibe o rótulo limpo **"PDF"** (em vez de "PDF Executivo").
    - Quando a opção PDF está selecionada, o botão primário de ação exibe **"Visualizar PDF"** com ícone de olho (`Eye`), com estado de carregamento "Gerando Visualização...".
    - Quando a opção Excel está selecionada, o botão mantém **"Baixar Excel (.xlsx)"** com ícone de download (`Download`).
- **Geração em Memória e Abertura no `FilePreviewModal`:**
  - `reportService.ts`: Funções `exportInventoryReport`, `exportAllocationsReport`, `exportTermsReport` e `exportContractsReport` ganharam suporte ao parâmetro booleano `preview?: boolean`. Quando ativo, o jsPDF gera o arquivo em memória (`doc.output('blob')`), cria a URL temporária com `URL.createObjectURL(blob)` e retorna `{ blob, blobUrl, filename }` sem chamar `doc.save(filename)`.
  - Páginas `Inventory.tsx` (Estoque Geral), `AllocationsTable.tsx` (Saídas & Em Uso), `TermsTab.tsx` (Termos de Posse) e `Contracts.tsx` (Contratos de TI):
    - Ao disparar exportação com formato `"pdf"`, chamam a função do relatório com `preview: true` e abrem imediatamente o resultado no componente integrado `<FilePreviewModal>`.
    - No modal, o usuário pode visualizar todas as páginas com zoom/navegação, imprimir diretamente ou clicar em "Baixar" para salvar no computador apenas se desejar.
    - Ao selecionar Excel, o download direto da planilha `.xlsx` continua operando normalmente com notificação toast de sucesso.
  - Saídas do Inventário (`QuickAddModal.tsx` & `Inventory.tsx`):
    - Ao finalizar uma saída com a opção "Gerar Termo de Responsabilidade e Posse" marcada, o sistema agora gera o PDF em memória via `generateResponsibilityTermPdf(term, { preview: true })` e abre o termo imediatamente no `<FilePreviewModal>`, em vez de forçar o download automático do arquivo para a máquina do usuário.

### 35. Filtros Fluidos com Mini Blocos e Animação de Grade na Seção de Biblioteca (FilterGrid)
- **Problema:** As páginas da seção Biblioteca (`/links`, `/arquivos`, `/ferramentas`, `/conhecimento`) continham botões simples de categoria estáticos sem transições fluidas e reorganização brusca dos blocos/cards ao alternar entre categorias.
- **Componentes (`Frontend/src/components/ui/filter-grid.tsx` & `filter-grid-demo.tsx`):**
  - Implementado o componente `<FilterGrid>` e os subcomponentes `<FilterChips>` e hook `useFilterGrid<T>`.
  - Mini blocos de filtro no topo com transição física de mola (`CELL`: stiffness 520, damping 34), layoutId persistente, suporte a teclado (ArrowRight, ArrowLeft, ArrowUp, ArrowDown, Home, End), badges de contagem e modo claro/escuro alinhado ao `--color-primary`.
  - Suporte a grades responsivas nativas (`gridClassName="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"`) com interpolação de layout via `AnimatePresence mode="popLayout"` e `motion.div layout="position"`.
- **Integração nas Páginas da Biblioteca:**
  1. `Links.tsx`: Mini blocos de categoria fluidos via `<FilterChips>` com contadores e animação de mola nos cards de links úteis.
  2. `Files.tsx`: Mini blocos de categoria com `<FilterChips>` e cards de arquivos reordenando-se fluidamente com `motion.div`.
  3. `Tools.tsx`: Mini blocos de categoria com `<FilterChips>` e cards de utilitários com transições animadas.
  4. `Knowledge.tsx`: Mini blocos de categoria com contadores de artigos e cards de documentação/procedimentos animados.
- **Preservação Total:** Mantidas todas as funcionalidades de busca textual, botão "Favoritos", botão "Limpar filtros", dropdowns de ação, modais de detalhes e paginação universal (`DataTablePagination`).
  - Refinamento de Transição: Os mini blocos de categoria utilizam fundo opaco sólido (`bg-card border-border`) e ativação tátil em mola in-place (`stiffness: 450, damping: 28`), eliminando artefatos de deslizamento cruzado por trás de botões translúcidos.

### 36. Animação Reativa e Fluida de Dropzone no Kanban de Tarefas (Meu Quadro)
- **Problema:** Colunas de status sem tarefas no Kanban de Demandas (`KanbanColumn.tsx`) mantinham permanentemente visível uma caixa com linha tracejada e texto "Solte aqui", gerando poluição visual quando nenhum card estava sendo arrastado. Além disso, ao arrastar e soltar cards, havia piscadas visuais (flicker) decorrentes de conflito entre `<AnimatePresence>` e transições CSS de layout.
- **Comportamento Reativo com `@dnd-kit` e CSS Transitions Sem Flicker:**
  1. **Estado Ocioso (Sem Arrasto):** Colunas vazias exibem apenas o rótulo limpo e discreto "Vazio" centralizado, sem bordas tracejadas.
  2. **Início do Arrasto (`activeTask` ativo):** As outras 2 colunas de destino exibem uma sobreposição semitransparente (`absolute inset-2 z-20` com `bg-card/85 backdrop-blur-[1px]`), com borda tracejada e o texto "Solte aqui". O rótulo "Vazio" transita suavemente para `opacity-0` sem desmontagem do DOM (evitando qualquer salto de layout).
  3. **Hover de Arrasto (`isOver` ativo):** Ao posicionar o card sobre a coluna sem soltar, a linha tracejada, o texto e o fundo transitam de forma fluida (`transition-all duration-150 ease-out`) para a cor primária vibrante (`border-primary text-primary bg-primary/10 shadow-sm`).
  4. **Término/Cancelamento do Arrasto (Soltura):** A dropzone desaparece com fade nativo de opacidade CSS em 150ms sem piscadas, e o estado "Vazio" retorna com suavidade. `KanbanBoard.tsx` previne disparos desnecessários de re-render filtrando `setOverId` apenas em mudanças de ID.

### 37. Limpeza Visual na Aba Saídas & Em Uso e no PDF de Saídas/Custódia
- **Tabela de Saídas & Em Uso (`Frontend/src/components/inventory/AllocationsTable.tsx`):**
  - Removida a coluna `Status` (`<TableHead>`, `<TableCell>` com os badges `Devolvido` / `Parcial` / `Em Uso` e imports não utilizados `CheckCircle2` e `Clock` de `lucide-react`), reduzindo redundância visual com a coluna de Quantidade (`X em uso`) e ajustando o `colSpan` dos estados de carregamento e lista vazia de `8` para `7`.
  - Preservados integralmente o filtro `statusFilter` em Filtros Avançados, o badge `Status da Alocação` no Modal de Detalhes, as 7 colunas restantes, os modais auxiliares e o controle RBAC (`canEdit`).
- **Relatório PDF de Saídas e Custódia (`Frontend/src/services/reportService.ts`):**
  - Em `exportAllocationsReport` (bloco `exportFormat === "pdf"`), removidos os 4 cards KPI redundantes (`Total de Registros`, `Saídas em Aberto / Em Uso`, `Unidades Sob Custódia`, `Totalmente Devolvidos`) e os cálculos auxiliares (`activeAllocations`, `returnedAllocations`, `totalPendingQty`, chamada a `renderKpiStrip`), iniciando a tabela `autoTable` diretamente abaixo do cabeçalho/filtros (`const currentY = renderPdfHeader(...)`).
  - Preservados integralmente o helper compartilhado `renderKpiStrip`, todas as 8 colunas da tabela PDF (incluindo a coluna `Status` no relatório) e o bloco de exportação Excel.

### 38. Remoção da Coluna Condição em Termos de Posse e Dropzone Unificada de Arquivos (Arraste, Ctrl+V e Clique)
- **Tabela de Termos de Posse (`Frontend/src/components/inventory/TermsTab.tsx`):**
  - Removida a coluna `Condição` (`<TableHead>` e `<TableCell>` com condição de entrega/devolução e valor estimado) da listagem principal, reduzindo ruído visual na grade de 10 para 9 colunas e ajustando o `colSpan` dos estados de carregamento e lista vazia de `10` para `9`.
  - Preservados integralmente o `DetailsModal` ao clicar na linha (mantendo `Condição de Entrega`, `Valor Estimado` e `Situação`), o modal de edição, os filtros avançados, a exportação e as demais 9 colunas.
- **Componente Reutilizável `<FileDropzone />` (`Frontend/src/components/common/FileDropzone.tsx`):**
  - Criado componente unificado de upload com suporte simultâneo a **clique/teclado**, **arrastar e soltar** (sem flicker via `dragCounterRef`) e **colar com `Ctrl+V`** (`paste` listener ativo apenas quando `pasteActive && !disabled`, ignorando colagens de texto sem chamar `e.preventDefault()`, com fallback de nome `arquivo-colado-${timestamp}.${ext}` quando `file.name` estiver vazio).
  - Adicionado suporte à validação de formato client-side via `accept` e `acceptErrorMessage?: string` (helper `matchesAccept` validando extensões `.ext`, wildcards `tipo/*` e MIME types exatos também para drag & drop e `Ctrl+V`, mantendo `accept`/`acceptErrorMessage` em `latestPropsRef` para evitar closures obsoletas).
  - Visual e transições CSS puras espelhando o padrão da dropzone do Kanban (`KanbanColumn.tsx`: `transition-all duration-150 ease-out`, estado ocioso discreto, realce em `primary` no drag-over com elevação sutil de `UploadCloud` e rótulo `"Solte aqui"`, e feedback tátil breve de ~280ms ao adicionar via drop/paste).
  - Validação centralizada contra os limites configurados (`multiple`, `accept`, `maxSizeMb`, `maxFiles` / `currentFileCount`) e exportação do helper `getBaseFileName(fileName)` para remoção segura apenas da última extensão.
- **Integração nos Modais de Criação/Edição:**
  - `Frontend/src/pages/Notices.tsx` (Novo Aviso): dropzone múltipla respeitando `uploadLimitMb`, com remoção de código morto (`handleFileChange` legado com 5MB hardcoded e `fileInputRef`).
  - `Frontend/src/components/tasks/CreateTaskModal.tsx` (Nova Demanda): dropzone compacta múltipla respeitando `uploadLimitMb` e limite de até 5 arquivos, com `max-h-[90vh] overflow-y-auto` no `DialogContent`.
  - `Frontend/src/pages/Files.tsx` (Novo Arquivo): dropzone compacta de arquivo único com autopreenchimento editável de `Nome de Exibição` via `getBaseFileName` (rastreado por `lastAutoFilledNameRef`) e `max-h-[90vh] overflow-y-auto` no `DialogContent`.
  - `Frontend/src/pages/Tools.tsx` (Nova/Editar Ferramenta): dropzone compacta de arquivo único com autopreenchimento em criação (`!toolToEdit`) preservando o nome existente ao editar, além de `max-h-[90vh] overflow-y-auto` no `DialogContent`.
  - `Frontend/src/components/contracts/ContractModal.tsx` (Novo/Editar Contrato): dropzone compacta de arquivo único (`multiple={false}`, `pasteActive={isOpen}`) respeitando `uploadLimitMb` via `useSettings()`, com validação `accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.webp"` e `acceptErrorMessage` alinhados ao `contractFileFilter` do backend (`Backend/src/middlewares/uploadMiddleware.ts`), sem autopreencher o `title` do contrato e preservando os cartões de anexo existente e arquivo selecionado.

### 39. Visualização Direta de Documento na Tabela de Contratos
- **Tabela de Contratos (`Frontend/src/pages/Contracts.tsx`):**
  - Na coluna `Documento`, substituído o botão composto por ícone + extensão em texto + ícone de download (que disparava `handleDownloadAttachment` diretamente) por um botão de ícone único (`<Button type="button" variant="ghost" size="icon">` com `<FileText className="w-4 h-4" />`, `title` e `aria-label` acessíveis) que abre o `<FilePreviewModal>` (`setPreviewContract(contract)`).
  - No `<FilePreviewModal>`, adicionada a prop `onDownload={!previewContract?.isBlob && previewContract ? () => handleDownloadAttachment(previewContract) : undefined}` para preservar a trilha de auditoria (`contractService.logDownload`) ao baixar um contrato real a partir do visualizador, mantendo o download nativo de blob para relatórios exportados (`isBlob: true`).
  - Preservados integralmente o botão `Exportar`, o item `Baixar Documento` no menu de ações (`...`), as demais colunas da tabela e o clique na linha para abertura de `ContractDetailsModal`.

### 40. Arquitetura Multi-Setor (Fase 1): Setores, Perfis Dinâmicos, Remoção `isAdmin` e RBAC Total
- **Objetivo:** Substituir os cargos fixos (`Role`) e a flag booleana legada `isAdmin` por uma base extensível com **Setores (`Department`)** e **Perfis de Acesso Dinâmicos (`AccessProfile`)**, protegendo 100% das rotas e eliminando vazamentos de escopo e configurações sensíveis.
- **Modelagem de Dados e Auto-Heal (`Backend/prisma/schema.prisma`, `20261124000000_departments_access_profiles`, `Backend/src/lib/dbInit.ts`, `Backend/prisma/seed.ts`):**
  - Criados os modelos `Department` (`id`, `name` único) e `AccessProfile` (`id`, `name` único, `description`, `legacyRole`, `isSystemAdmin`, `isSystemDefault`, `permissions` JSONB).
  - Modelo `User` recebeu `profileId` (`onDelete: Restrict`) e `departmentId` (`onDelete: SetNull`) indexados, mantendo `role` e `isAdmin` sincronizados a partir do `AccessProfile` para compatibilidade retroativa.
  - Em `dbInit.ts`, `IDEMPOTENT_SCHEMA_SYNC_SQL` executa DDL idempotente de criação de tabelas, índices, colunas e chaves estrangeiras, e `seedAndBackfillAccessControl` garante o setor padrão `"TI"` e os 6 perfis padrão (sem sobrescrever perfis existentes), mesclando a `RBAC_MATRIX` legada com baseline compatível para os novos recursos (`dashboard`, `notices`, `messages`, `tasks`, `reminders`, `terms`, `departments`) e realizando backfill em usuários com `profileId` ou `departmentId` nulos.
- **Catálogo RBAC, Autenticação Viva e Anti-Escalação (`Backend/src/lib/rbacCatalog.ts`, `jwt.ts`, `authMiddleware.ts`, `rbacMiddleware.ts`):**
  - `rbacCatalog.ts` centraliza a allowlist oficial `ALLOWED_RESOURCE_ACTIONS` (25 recursos) e `sanitizePermissions`, descartando recursos/ações fora da allowlist e zerando ações quando `'view'` é removido.
  - `requireAuth` consulta o estado vivo do usuário (`user_auth_${userId}`, TTL 60s) e o perfil vivo em `ACCESS_PROFILES_MAP`, bloqueando contas inativas com `403` e populando `req.user` com `isSystemAdmin`, `profileId`, `departmentId` e `permissions`.
  - `requireAdmin` passa a verificar `req.user?.isSystemAdmin === true`.
- **APIs de Perfis, Setores, Usuários com Escopo e Proteção Total de Rotas:**
  - Endpoints `/api/access-profiles` (`GET /me`, `GET /`, `POST /`, `PUT /:id`, `DELETE /:id`) com proteção contra edição do perfil `Administrador` (`isSystemAdmin`), imutabilidade de nome dos perfis padrão, bloqueio de exclusão se houver usuários vinculados, invalidação de cache RBAC e emissão de eventos WebSocket `rbac:updated` e `settings:updated`.
  - Endpoints `/api/departments` (`GET`, `POST`, `PUT /:id`, `DELETE /:id`) protegidos por `departments` e bloqueando exclusão quando vinculados a usuários.
  - `GET /api/users` suporta `scope=tasks` e `scope=messages` (retornando projeção enxuta apenas de usuários `ACTIVE` com permissão no módulo), enquanto a listagem completa exige `users:view`. `POST`/`PUT` de usuários usam schemas Zod estritos sem `isAdmin`/`role`, aplicam salvaguarda do último Administrador ativo e bloqueiam escalação de privilégios por não-administradores.
  - Rotas antes abertas (`dashboard`, `notices`, `messages`, `reminders`, `tasks` leitura, `share`) passam a exigir `requirePermission` / `hasUserPermission` (`tools`/`files`). `knowledgeRoutes.ts` alinhado ao recurso canônico `'knowledge'` (antes `'knowledge_base'`). `settingsController.ts` bloqueia leitura indevida de `DEFAULT_PASSWORD`, `SUPPORT_EMAIL`, `SUPPORT_PHONE` e `RBAC_MATRIX`, e restringe `uploadBrandImage` à allowlist `['BRAND_LOGO', 'BRAND_FAVICON']`. `SearchController.ts` usa `hasUserPermission` e corrige o recurso `knowledge`.
  - **Hardening de Auth, Transações e Socket.IO:** `POST /api/auth/register` bloqueia auto-cadastro público com `403` após existir o 1º usuário; `register` e `setupSystem` usam `pg_advisory_xact_lock(918273645)` em transação atômica contra race condition; `UserController` usa `pg_advisory_xact_lock(918273646)` na salvaguarda do último `isSystemAdmin` ativo; `TaskController` valida que `assigneeIds` estão `ACTIVE` e possuem `tasks:view`. Handshake do Socket.IO (`Backend/src/lib/socket.ts`) autentica usuário/perfil vivo, ingressa em salas por permissão (`perm:notices`, `perm:tasks`, `perm:users`, `perm:messages`, `perm:dashboard`), segmenta emissões por sala e desconecta/re-sincroniza sockets imediatamente via `disconnectUserSockets` e `syncConnectedSocketRooms`.
- **Frontend Dinâmico, Remoção de `isAdmin` e Landing Automática:**
  - `useAllPermissions()` consome `GET /api/access-profiles/me` (`['my-access-profile']`) e reage em tempo real a `rbac:updated`, `settings:updated` e `user:updated` (deslogando imediatamente usuários inativados).
  - `PermissionMatrix.tsx` gerencia perfis dinâmicos (+ Novo Perfil, editar/excluir customizados, bloqueio do Administrador com nota de privacidade de cofres por setor); `BaseRegisters.tsx` adiciona gestão de **Setores**; `UserModal.tsx` e `Users.tsx` removem completamente `isAdmin`/Privilégios e passam a operar com **Perfil de Acesso** e **Setor**.
  - `App.tsx` adiciona `HomeRoute` com redirecionamento via `getFirstAllowedRoute`, protege todas as rotas com `<ProtectedRoute>`, `Sidebar.tsx` e `StatsCards.tsx` condicionam contadores e cards por permissão (zero 403), `Knowledge.tsx` e `Notices.tsx` alinham botões de ação ao RBAC e `Messages.tsx`/`QuickMessage.tsx` isolam a query em `['scoped-users', 'messages']` para evitar colisão de prefixo com `['users']`.

### 41. Fase 2 — Multi-Cofres de Senhas (Isolamento Estrito e Privacidade Total)
- **Princípio Fundamental de Segurança (Zero Bypass de Administrador):**
  - Nenhum perfil — nem mesmo `isSystemAdmin === true` — pode ler, criar, editar ou excluir credenciais, categorias ou membros de um cofre onde não possua vínculo explícito em `PasswordVaultMember`.
  - O Administrador não pode se auto-adicionar a cofres setoriais de terceiros nem transferir gerência emergencial para si mesmo (`newManagerUserId === req.user.userId` retorna `403`).
  - Todas as mutações de cofres, membros e transferências emergenciais gravam trilha obrigatória em `AuditLog` (`entity: 'PasswordVault'`, `userId`, `ipAddress`, `action`, `details`).
- **Modelagem de Dados e Auto-Heal (`Backend/prisma/schema.prisma`, `20261124120000_password_vaults`, `Backend/src/lib/dbInit.ts`):**
  - Criado enum `VaultRole` (`MANAGER`, `EDITOR`, `VIEWER`) e modelos `PasswordVault`, `PasswordVaultDepartment` e `PasswordVaultMember`.
  - `PasswordCategory` e `Password` passam a exigir `vaultId` (`onDelete: Cascade`), com unicidade composta `@@unique([name, vaultId])` em `PasswordCategory` (eliminando `@unique` global de `name`).
  - `dbInit.ts` aplica DDL idempotente (com `vaultId` inicialmente nullable) e executa `seedAndBackfillPasswordVaults`: garante o cofre setorial `"Cofre TI"` para o setor `"TI"`, realiza backfill de categorias/senhas órfãs antes de aplicar `SET NOT NULL`, e realiza o backfill de membros iniciais do `"Cofre TI"` somente quando o cofre ainda não possui membros (`count === 0`).
  - `deleteDepartment` (`auxiliaryController.ts`) bloqueia exclusão de setores vinculados a usuários, `sectorVaults` ou `sharedVaults`.
- **APIs de Cofres, Credenciais, Categorias e Busca Global:**
  - `/api/password-vaults`: `GET /mine`, `GET /admin` (apenas metadados, zero senhas/categorias), `GET /admin/candidates`, `POST /`, `PUT /:vaultId`, `DELETE /:vaultId` (bloqueia se `_count.passwords > 0`), `POST /:vaultId/transfer-manager`, CRUD de membros (`/members`, `/candidates`, com `pg_advisory_xact_lock(918273647)` impedindo rebaixar/remover o último `MANAGER` ativo) e CRUD de categorias isoladas por cofre (`/categories`).
  - `/api/passwords` (`passwordController.ts`, `passwordRoutes.ts`): exige `passwords:view` na rota e aplica autorização por `VaultRole` (`MANAGER`=CRUD, `EDITOR`=CRU, `VIEWER`=R), validando `category.vaultId === vaultId` contra IDOR e proibindo alteração de `vaultId` em `PUT`.
  - Rotas legadas (`/api/password-categories` e `/api/admin/password-categories`) e `SearchController.ts` filtram estritamente por `PasswordVaultMember`, com resultados da busca global retornando `Cofre: <Nome> > <Categoria>` e link `/senhas?vault=<vaultId>&view=<pwdId>`.
- **Frontend Multi-Cofres e Governança (`Frontend/src/pages/Passwords.tsx`, `Frontend/src/components/passwords/`, `BaseRegisters.tsx`):**
  - `Passwords.tsx` exibe `<AnimatedTabs>` (`Meus Cofres` / `Governança de Cofres`) exclusivamente para `isSystemAdmin`; seletor inteligente oculta a barra quando há 1 cofre, exibe barra com contagem para 2+ cofres e empty state claro para 0 cofres; deep-link `?vault=&view=` seleciona o cofre e abre `DetailsModal` em modo leitura.
  - Criados `VaultModal.tsx`, `VaultMembersModal.tsx`, `VaultCategoriesModal.tsx` e `AdminVaultsPanel.tsx` (metadados + transferência emergencial auditada).
  - Removida a aba obsoleta `"Categorias de Senhas"` de `BaseRegisters.tsx`.

### 42. Permissões Dinâmicas de RBAC para Cofres de Senhas
- **Renomeação de Módulo no RBAC:**
  - O módulo de senhas no catálogo RBAC (`Frontend/src/lib/rbac.ts`) foi renomeado de `"Senhas"` para `"Cofre de Senhas"`.
- **Ações e Papéis Dinâmicos:**
  - `view`: Acesso à visualização de credenciais e cofres dos quais o usuário é membro explícito.
  - `create`: Permite ao usuário criar novos cofres para seu setor, independentemente de ser gerente de outro cofre. Desbloqueia automaticamente a aba **"Governança de Cofres"** no frontend.
  - `edit`: Permite editar dados e configurações de cofres (para o criador ou gerente com essa permissão, ou administrador).
  - `delete`: Permite excluir cofres vazios (para o criador com essa permissão, ou administrador).
- **Escopo e Visibilidade na Governança:**
  - Na aba "Governança de Cofres", usuários comuns com `passwords.create` visualizam **apenas os cofres criados por eles mesmos** (`createdById === user.id`), enquanto administradores do sistema mantêm visibilidade global.
  - Criação de cofre por usuário comum: define automaticamente o usuário como **Gerente Principal** (`MANAGER`), restringe a escolha de novos gerentes adicionais exclusivamente aos colegas de seu próprio setor, e fixa o setor do cofre como seu setor de vínculo.
- **Melhorias de Usabilidade:**
  - `VaultManageModal`: Unificação do gerenciamento de cofre em modal tabulado com abas na ordem **Membros → Categorias → Editar Cofre**, rascunho em memória e persistência atômica no botão "Salvar".
  - Filtros avançados com até 2 itens foram posicionados de forma inline ao lado da caixa de busca em `Passwords.tsx`, `Wifi.tsx` e `IPs.tsx`.

### 43. Refinamento do Modal de Cofre e Correção da Persistência de Avatar
- **Modal de Novo Cofre (`VaultModal.tsx`):**
  - Removido o card redundante **"Setor do Cofre"** do fluxo de criação por usuário comum (o setor continua exibido no card "Cofre Setorial" no topo do formulário).
  - No card do **Gerente Principal**, o avatar exibe a foto de perfil real do usuário logado (via `getAvatarUrl` + `<Avatar>`), em vez do placeholder textual "Você".
  - Na lista de seleção de gerentes/candidatos (admin e usuário comum), cada colaborador agora exibe seu avatar com fallback de iniciais coloridas.
- **Criação de Cofre centralizada na Governança (`Passwords.tsx`):**
  - Removido o botão **"Novo Cofre"** da aba "Meus Cofres"; a criação passa a ocorrer exclusivamente na aba "Governança de Cofres" (`AdminVaultsPanel`).
  - O botão de engrenagem (gerenciar cofre) mantém o ícone animado e passa a exibir o rótulo **"Config. Cofre"**.
- **Persistência do Avatar (bug antigo):**
  - Adicionada re-sincronização do usuário autenticado no `AppLayout.tsx` via `GET /auth/me` ao montar a aplicação, mesclando a resposta no store (`useAuth`) com `login({ ...current, ...fresh })`. Isso garante que o avatar (e demais dados de perfil) reflitam sempre o estado atual do banco após re-login/reload, eliminando o sintoma de "foto some ao sair e entrar na conta" causado por estado local defasado.
  - **Candidatos a membros (`getVaultMemberCandidates`):** o endpoint passou a retornar **todos** os colaboradores elegíveis do escopo (sem excluir os já-membros no servidor). A exclusão dos já-membros é feita no cliente via `availableCandidates = candidates - localMembers`, permitindo que um membro removido apenas no rascunho local (sem salvar) volte a aparecer imediatamente na lista de elegíveis.

### 44. Hardening de Segurança Pós-Auditoria (Cofres, Avatar e Sessão)
- **Autorização de Cofres sem Bypass do Criador (`passwordVaultController.ts`, `AdminVaultsPanel.tsx`):**
  - Removida a autorização residual baseada em `isCreator` em `updateVault` e `deleteVault`; não-admins agora precisam cumulativamente da permissão RBAC (`passwords:edit`/`delete`), vínculo explícito ativo como `MANAGER` no cofre e compatibilidade de setor (`departmentId === req.user.departmentId` para cofres setoriais).
  - `getAdminVaults` para não-admins filtra também por `members: { some: { userId, role: 'MANAGER' } }` e setor compatível, evitando acesso/enumeração por ex-membros ou usuários transferidos.
  - `updateVaultMemberRole` e `removeVaultMember` verificam o papel `MANAGER` do requisitante dentro de `prisma.$transaction` após `pg_advisory_xact_lock`, eliminando TOCTOU; `$executeRawUnsafe` restantes em `passwordVaultController.ts` e `AuthController.ts` padronizados para `$executeRaw`.
- **Upload Seguro de Avatar (`uploadMiddleware.ts`, `authRoutes.ts`):**
  - `PATCH /api/auth/me` passa a usar `avatarUpload` com `avatarFileFilter` exigindo **MIME e extensão** estritamente de imagens raster seguras (`.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`), bloqueando `.svg`/`.html` e prevenindo Stored XSS same-origin; erros de Multer/fileFilter em `withDynamicLimit` retornam HTTP `400`.
- **Sincronização Segura de Sessão (`useAuth.ts`, `AppLayout.tsx`, `Profile.tsx`):**
  - Criada ação `updateUser(partialUser)` no `useAuth` que aborta se `!isAuthenticated || !token || !user`, preserva `localStorage`/`sessionStorage` ativo e não reinicia o Socket.IO, evitando ressurreição pós-logout com token vazio; `AppLayout.tsx` trata HTTP `403` no `/auth/me` com `logout()`.
- **Alinhamento RBAC e Salvamento Determinístico (`Passwords.tsx`, `VaultManageModal.tsx`):**
  - Aba `"Editar Cofre"` no `VaultManageModal` condicionada a `isManager && canEditVault` (`passwords:edit`).
  - Substituído `Promise.all` heterogêneo em `handleSaveAll` por execução sequencial determinística (edição do cofre -> categorias -> adições/promoções de membros -> remoções de terceiros -> auto-rebaixamento/auto-remoção por último) com restauração de ex-membro no rascunho a partir de `serverMembers` e invalidação garantida no `finally` quando houver mutação parcial.

### 45. Governança por Gerência Ativa e Travas de Integridade em Usuários
- **Governança de Cofres baseada em `MANAGER` explícito (`passwordVaultRoutes.ts`, `passwordVaultController.ts`, `Passwords.tsx`, `AdminVaultsPanel.tsx`):**
  - `GET /api/password-vaults/admin` exige `passwords:view` na rota e valida no controller acesso para `isSystemAdmin` ou qualquer permissão administrativa de cofre (`create`/`edit`/`delete`).
  - Para não-admins, a aba **Governança de Cofres** lista todos os cofres compatíveis com seu setor onde o usuário possui papel explícito `MANAGER` (removendo o filtro restritivo por `createdById`). Assim, gerentes promovidos passam a governar o cofre e ex-gerentes rebaixados/removidos deixam de vê-lo; o botão **`Novo Cofre`** permanece exclusivo de `passwords:create`.
- **Travas de Integridade em Usuários (`UserController.ts`):**
  - `deleteUser` e `updateUser` adquirem os advisory locks em ordem determinística (`918273646 -> 918273647`).
  - **Inativação (`status: 'INACTIVE'`):** bloqueada com HTTP `400` se o usuário for o único `MANAGER` ativo de algum cofre ou possuir tarefas em aberto (`TODO`, `IN_PROGRESS`, `AWAITING_CONFIRMATION`) como responsável ou solicitante.
  - **Troca de setor (`departmentId`):** bloqueada com HTTP `400` se o usuário for o único `MANAGER` ativo de algum cofre setorial do setor de origem.
  - **Exclusão (`deleteUser`):** bloqueada com HTTP `400` se for único `MANAGER` ativo de cofre, tiver tarefas em aberto ou possuir qualquer vínculo histórico (`tasks`, `avisos`, `recados`, `movimentações/alocações de inventário`, `termos`, `artigos`, `arquivos`), orientando o uso de **Inativar** para preservar auditoria e evitar cofres órfãos ou erro de FK.

### 46. Fase 3 — Termos de Responsabilidade Granulares e Blindagem de `/uploads`
- **RBAC Granular de Termos (`rbacCatalog.ts`, `rbac.ts`, `dbInit.ts`, `termRoutes.ts`, `termController.ts`, `TermsTab.tsx`, `ReturnAllocationModal.tsx`, `SearchController.ts`):**
  - Todas as rotas de `/api/terms` foram desacopladas de `inventory`: `terms` passa a possuir exatamente as ações `['view', 'attach_signed', 'edit', 'return', 'delete']` (removendo `create`, pois termos só nascem vinculados a uma saída de inventário; `POST /api/terms` fica protegido por `inventory:edit`).
  - Adicionada ação dedicada `terms:return` ("Registrar Devolução") em `POST /api/terms/:id/return`, permitindo que perfis com acesso apenas a Termos realizem a devolução (com estorno automático de estoque, baixa em Saídas & Em Uso e trilha em `InventoryTransaction`) sem liberar acesso/edição direta no módulo de Inventário.
  - `dbInit.ts` realiza migração idempotente única nos perfis não-admin existentes que ainda possuem `'create'` em `terms` (removendo `'create'` e derivando `'return'` quando aplicável).
  - Adicionado endpoint `GET /api/terms/devices` (`terms:view`) para popular o filtro de dispositivos sem expor nem depender de `/api/inventory/items`.
  - Adicionada busca em Termos de Responsabilidade em `SearchController.ts` condicionada a `terms:view` (link para `/inventario?tab=terms&view=...` quando possui `inventory:view`, ou `/termos?view=...` quando possui apenas `terms:view`).
  - No `TermsTab.tsx`, anexar/substituir/remover termo assinado exige `terms:attach_signed`; devolver exige `terms:return` (chamando `POST /api/terms/:id/return` via `ReturnAllocationModal` com flag `returnViaTermEndpoint`); editar/excluir termo exige `terms:edit`/`delete`; visualizar PDF, baixar assinado, detalhes e exportar exigem apenas `terms:view`.
- **Navegação Híbrida (`/termos` vs `/inventario`):**
  - Criada página dedicada `Frontend/src/pages/Terms.tsx` (`/termos`, `ProtectedRoute resource="terms"`), exibida na Sidebar para usuários com `terms:view` que **não** possuem `inventory:view` (`hideWhenResource: 'inventory'`); quem tem `inventory:view` continua acessando pela aba em `/inventario` (também condicionada a `terms:view`).
  - Atualizado `LANDING_ROUTE_ORDER` em `Frontend/src/lib/rbac.ts` com `/termos`.
- **Blindagem de Arquivos Sensíveis (`protectedUploadController.ts`, `server.ts`, `uploadMiddleware.ts`, `utils.ts`, `FilePreviewModal.tsx`):**
  - `GET /uploads/terms/:filename` (`terms:view`) e `GET /uploads/contracts/:filename` (`contracts:view`) servidos exclusivamente após `requireAuth` + `requirePermission` + validação contra path traversal, headers `X-Content-Type-Options: nosniff` e `Cache-Control: private, no-store`.
  - Barreira anti-bypass montada antes de `express.static('/uploads')` bloqueia qualquer tentativa direta, URL-encoded, caixa mista, pontos/espaços finais Win32 (`.replace(/[. ]+$/, '')`), nomes curtos 8.3 (`~`) e streams NTFS (`:`) em `/terms` e `/contracts`, preservando `/uploads/brand` e avatares.
  - `signedTermFileFilter` valida **MIME e extensão** conjuntamente (`.pdf`, `.jpg`, `.jpeg`, `.png`, `.webp`); nomes originais de arquivos em `termController.ts` e `contractController.ts` são sanitizados via `sanitizeFilename`, e `FilePreviewModal` constrói impressão de imagem exclusivamente via DOM API (eliminando `document.write` contra Stored XSS).
  - `termController.ts` aplica `safeTermInclude` (projeção estrita de `allocation` sem `devicePassword`, `remoteUser`, `rca` nem contadores de estoque) e exige permissão de `inventory` em `returnTerm`/`deleteTerm` quando houver alocação vinculada.
  - `downloadFile` e `FilePreviewModal` buscam `/uploads/terms/*` e `/uploads/contracts/*` via `fetch` autenticado (`Authorization: Bearer <token>` -> Blob URL com cleanup automático), sem fallback público para URLs protegidas. `ContractDetailsModal` também passa `onDownload={handleDownload}` no preview para preservar a trilha de auditoria.

### 47. Padronização de Button Loading State, Trava Síncrona Anti-Duplicidade e ConfirmDialog Assíncrono
- **Motivação:** Em cenários de lentidão de rede/servidor, diversos botões de criação, atualização, aprovação, upload e exclusão permaneciam habilitados após o primeiro clique (ou não possuíam trava síncrona contra cliques no mesmo frame), gerando cadastros e ações duplicadas. Além disso, o `ConfirmDialog` fechava sincronamente antes da conclusão de `onConfirm`.
- **Base Reutilizável (`button.tsx`, `useAsyncAction.ts`, `confirm-dialog.tsx`):**
  - `Frontend/src/components/ui/button.tsx`: Adicionadas props `loading?: boolean` e `loadingText?: string`, desabilitando automaticamente o botão, aplicando `aria-busy` e exibindo `<Loader2 className="animate-spin" />` (mantendo comportamento seguro quando `asChild={true}` para não quebrar `<Slot>` e modo compacto para `size="icon"`).
  - `Frontend/src/hooks/useAsyncAction.ts`: Criados os hooks `useAsyncAction` (trava síncrona imediata via `useRef` + estado reativo `isLoading`) e `useKeyedAsyncAction` (travas independentes por chave para ações em linhas de tabelas/cards).
  - `Frontend/src/components/ui/confirm-dialog.tsx`: Atualizado para aceitar `onConfirm: () => void | Promise<void>` e `loadingText?: string`, aguardar a resolução da promise antes de fechar, travar fechamento (`ESC`, clique fora, botão `Cancelar`) durante a execução e exibir spinner no botão de confirmação.
- **Cobertura no Frontend:**
  - Fluxos críticos protegidos com trava síncrona + feedback de carregamento: `Inventory.tsx` (itens e categorias), `Passwords.tsx` (submissão com criação inline de categoria), `Tasks.tsx` + `RequestedTasksTable.tsx` (aprovações individuais e em lote), `Reminders.tsx` (adicionar, concluir/reabrir e excluir), `Files.tsx` e `Tools.tsx` (upload/edição, download/compartilhamento FileKiwi e favoritos), `Links.tsx` (salvar e favoritar), `Notices.tsx` e `Messages.tsx` (salvar, fixar, enviar texto/áudio), `TermsTab.tsx` (editar termo, remover anexo assinado e excluir), `IdentitySettings.tsx` / `PolicySettings.tsx`, e `Contracts.tsx` / `ContractDetailsModal.tsx` (auditoria de download).
  - Padronização visual (`<Button loading=...>` + bloqueio de `Cancelar`/fechamento do diálogo durante envio) e conversão dos `ConfirmDialog` para `mutateAsync` / `async` nos demais fluxos (`QuickAddModal`, `BatchAddModal`, `IPs`, `Network`, `Wifi`, `Knowledge`, `RichTextEditor`, `Users`, `AdminVaultsPanel`, `VaultCategoriesModal`, `VaultMembersModal`, `VaultManageModal`, `BaseRegisters`, `PermissionMatrix`, `Profile`, `CreateTaskModal`, `EditTaskModal`).

### 48. Fase 2 — Lazy Loading, Code Splitting, Otimização de Bundle e Mídia
- **Objetivo:** Eliminar o bundle monolítico inicial (`3.525,87 kB` / `1.024,56 kB` gzip no chunk `index-*.js`), evitar carregamentos antecipados de bibliotecas pesadas e fetches prematuros em modais fechados, além de otimizar mídia fora da primeira dobra.
- **Code Splitting por Rota e Componentes Pesados (`App.tsx`, `AppLayout.tsx`, `lazyNamed.ts`, `RouteLoader.tsx`):**
  - Criados `Frontend/src/lib/lazyNamed.ts` (wrapper tipado para named exports com `React.lazy`) e `Frontend/src/components/common/RouteLoader.tsx`.
  - Todas as 20 páginas em `App.tsx` foram convertidas para `lazyNamed(...)` com `<Suspense fallback={<RouteLoader />}>` envolvendo `<Routes>` e `<Outlet />` no `AppLayout.tsx`.
  - Aplicado lazy loading + `<Suspense>` sob demanda em `RichTextEditor` (`Knowledge.tsx`), abas de `Settings.tsx`, abas e modais de `Inventory.tsx`, `AdminVaultsPanel` + modais em `Passwords.tsx`, tabelas/modais em `Tasks.tsx`, e wrappers transparentes com montagem condicional em `ShareModal.tsx` (`ShareModalContent.tsx`, isolando `qrcode.react`) e `FilePreviewModal.tsx` (`FilePreviewModalContent.tsx`).
- **Dynamic Import de Relatórios e PDFs (`reportService.ts` e 6 consumidores):**
  - `reportService.ts` passou a carregar `jspdf` + `jspdf-autotable` (`loadPdfLibs`) e `exceljs` (`loadExcelJS`) exclusivamente dentro das funções assíncronas no momento do clique, mantendo apenas `import type jsPDF` para tipagem.
  - Consumidores (`Contracts.tsx`, `Inventory.tsx`, `Knowledge.tsx`, `AllocationsTable.tsx`, `QuickAddModal.tsx`, `TermsTab.tsx`) passaram a usar `await import('@/services/reportService')`.
- **Otimização de Vendors, Queries e Mídia (`vite.config.ts`, `package.json`):**
  - Configurado `build.rollupOptions.output.manualChunks` em `vite.config.ts` separando `react-vendor`, `radix-ui`, `query-state`, `motion-vendor`, `tiptap-vendor`, `dnd-vendor`, `pdf-vendor`, `excel-vendor`, `socket-vendor`, `icons-vendor`, `date-vendor` e `forms-vendor`.
  - Unificada animação em `motion/react` (`Sidebar.tsx`, `Passwords.tsx`), removidos pacotes `framer-motion` e `recharts` (sem uso) do `package.json`, e removidos os `import('sonner')` redundantes em `Messages.tsx`.
  - Adicionado `enabled: isOpen` / `enabled: open` nos 5 `useQuery` de modais que disparavam requests antes de abrir (`ContractModal`, `CreateTaskModal`, `EditTaskModal`, `QuickAddModal`, `BatchAddModal`).
  - Adicionado `loading="lazy"` + `decoding="async"` padrão em `AvatarImage` (`avatar.tsx`, com `loading="eager"` preservado em `Header.tsx` e `Profile.tsx`), imagens do chat (`Messages.tsx`, com `preload="metadata"` em vídeo) e `ResizableImage.tsx`.
- **Resultado Real no Build (`vite build`):**
  - Entry chunk `index-*.js` reduzido de **3.525,87 kB (1.024,56 kB gzip)** para **123,77 kB (37,19 kB gzip)** (`-96,5%` no JS de entrada), com `excel-vendor` (`940,20 kB`), `tiptap-vendor` (`461,23 kB`) e `pdf-vendor` (`423,19 kB`) carregados apenas sob demanda.

### 49. Migração do Compartilhamento FileKiwi para API v3 (`@file-kiwi/node@2.0.0`)
- **Descarte Técnico do Wormhole (`wormhole.app`):** Não possui API pública oficial (REST ou SDK). Soluções da comunidade (`wormhole-cli`) dependem de Chromium headless/Puppeteer (~250 MB), sendo inviáveis/frágeis para produção no Windows Server.
- **Migração para FileKiwi API v3 (`Backend/package.json`, `shareController.ts`):**
  - Atualizado `@file-kiwi/node` de `1.0.9` (endpoint depreciado `/v1/delivery-webfolder`) para `2.0.0` (API v3 `/v3/folders` com OAuth 2.0 PKCE).
  - A autenticação no servidor é realizada uma única vez via `npx --prefix Backend filekiwi login`, salvando `accessToken` e `refreshToken` em `auth.json` (`~/.config/filekiwi/auth.json` ou caminho customizado via `FILEKIWI_AUTH_FILE`) com renovação automática pela própria biblioteca. Também suporta `FILEKIWI_ACCESS_TOKEN`.
  - Mantido 100% de compatibilidade do contrato JSON de resposta consumido pelo Frontend (`webfolderUrl`, `webfolderId`, `retentionHours`, `fileCount`, `totalSize`, `status`, `progress`), com mapeamento de erros claros para ausência de login (`503`), limite diário (`429`) e endpoint depreciado/indisponível (`502`).
- **Endurecimento de Segurança Aplicado (`shareController.ts`, `ShareModalContent.tsx`, `.gitignore`):**
  - Staging movido de `uploads/temp-filekiwi/` (público) para `Backend/tmp-share/` (fora do `express.static('/uploads')` e ignorado no `.gitignore`), preservando hardlinks no mesmo volume.
  - Validação contra path traversal reforçada com `uploadsDir + path.sep`.
  - Deduplicação e limite máximo de `50` itens por compartilhamento.
  - Verificação de ownership (`ownerUserId`) na consulta de progresso (`GET /api/share/filekiwi/:webfolderId/progress`).
  - Validação explícita de protocolo `https:` antes de `window.open` no `ShareModalContent.tsx`.

### 50. Módulo de Custos de Impressão e Comandas (`/impressoes`)
- **Escopo e Regras de Negócio:**
  - Modelos Prisma: `Printer` (`serialNumber @unique`, `active`), `PrintingMonthlyBatch` (`referenceMonth @unique` em `YYYY-MM`, `pageUnitPrice` snapshot, `notes` opcional para Obs./Nº NF, totais persistidos) e `PrintingEntry` (`type: CONSUMPTION | COMANDA`, snapshots de `label`/`serialNumber`/`sector`/`unitPrice`).
  - Configuração global `PRINTING_PAGE_PRICE` em `AppSetting` (padrão `0.03`), alterável por `printing:edit` sem impactar meses já salvos.
  - Mês salvo é estritamente imutável: para refazer, usuário com `printing:delete` exclui o fechamento no Histórico e lança novamente.
  - Leitura anterior (`CONSUMPTION`) busca automaticamente a última `currentReading` da impressora em meses `< referenceMonth`. Quando encontrada, é travada no modal e imposta pelo backend; se ausente, permite digitação manual (`>= 0`). Proíbe `previousReading > currentReading` e impressora duplicada no mesmo mês.
  - Campo de setor em impressoras e comandas é texto livre com sugestões (`<datalist>`) combinando `Department` + setores já utilizados.
  - Todos os cálculos (`consumption = currentReading - previousReading`, `amount = roundCurrency(consumption * pageUnitPrice)`) e totais são recalculados dentro de `prisma.$transaction` no backend com `AuditLog`.
  - Impressoras com vínculo no histórico não podem ser excluídas fisicamente (orienta desativação).
- **RBAC e Navegação:**
  - Recurso `printing` no grupo `Geral` (`view`, `create`, `edit`, `delete`): `view` habilita menu/histórico/relatórios; `create` lança mês (adiciona/edita/exclui linhas do rascunho); `edit` gerencia impressoras e valor por página; `delete` exclui lançamento mensal no Histórico.
  - Item próprio `Impressões` abaixo de `Contratos` na `Sidebar` e entrada estática na `GlobalSearch`.
- **Frontend e Proteção de Rascunho (`UnsavedChangesContext`):**
  - Contexto global com `beforeunload` (fechar aba/F5) e interceptação via `<ConfirmDialog>` em cliques de navegação (`Sidebar`, `Header`, `GlobalSearch`) e troca de mês quando houver registros não salvos no rascunho.
  - Relatórios PDF (A4 landscape, padrão `PDF_THEME` + 3 logos Grupo Serrana + preview no `FilePreviewModal`) e Excel (`.xlsx` com abas `Lançamento Mensal` e `Rateio por Setor`).
  - Sincronização idempotente em `dbInit.ts` + migration `20261228000000_printing_costs`.
