# SCTI 2: Cronograma e Módulos de Desenvolvimento

Este documento serve como nosso mapa principal do projeto. Trabalhamos iterativamente, construindo os módulos (Modelagem > Backend > Frontend > Integração) seguindo o planejamento abaixo.

### Fase 1: Fundação (Concluída)
- [x] **Auditoria do Frontend:** Analisar arquitetura, componentes e refatorar.
- [x] **Setup Base do Backend:** Inicializar o Node.js, Express, Prisma (PostgreSQL).

### Fase 2: Autenticação e Controle de Acesso (Concluída)
- [x] Autenticação e JWT.
- [x] Integração da página de Login.
- [x] Gestão de Usuários.

### Fase 3: Dashboard e Produtividade (Concluída)
- [x] Tarefas (Kanban, Solicitações, Histórico).
- [x] Modelar e Integrar Lembretes (`Reminders.tsx`).
- [x] Integrar as estatísticas gerais na tela principal (`Dashboard.tsx`).

### Fase 4: Sistema de Comunicação e Socket.io (Concluída)
- [x] Integração do WebSocket.
- [x] Implementação do Mural de Avisos com Socket.io.
- [x] Implementação do Chat de Recados (efêmero) com mensagens fixadas.
- [x] Sincronização e Cron para exclusão de mensagens (`Notices.tsx`).
- [x] Integrar a tela de Recados (`Messages.tsx`) com WebSocket no React.

### Fase 5: Gestão de Recursos de TI e Controle de Ativos (Concluída)
- [x] Modelar e criar APIs para `Wifi`, `Password`, `IP`, `NetworkResource` e `Inventory`.
- [x] Integrar a tela de Wi-Fi (`Wifi.tsx`).
- [x] Integrar a tela de Senhas Seguras (`Passwords.tsx`).
- [x] Integrar a tela de Gestão de IPs (`IPs.tsx`).
- [x] Integrar a tela de Recursos de Rede (`Network.tsx`).
- [x] Integrar a tela de Inventário (`Inventory.tsx`) com filtros avançados, ordenação de colunas e controle de estoque (`Total`, `Disponível`, `Disp. c/ Avaria`, `Em Uso`).
- [x] Módulo de Controle: Celulares e Tablets (`Mobiles.tsx`).
- [x] Módulo de Controle: Coletores de Dados (`Collectors.tsx`).
- [x] Módulo de Controle: Notebooks (`Notebooks.tsx`).
- [x] Sincronização granular bidirecional entre Controle de Dispositivos e Inventário (com dedução/estorno por modelo e opção de retorno com avaria na exclusão).
- [x] Configurações de Vínculo de Categorias (`Settings.tsx`).
- [x] Diálogos unificados de confirmação de exclusão (`ConfirmDialog.tsx`).

### Fase 6: Base de Conhecimento, Ferramentas, Links e Arquivos (Concluída)
- [x] Modelar e integrar Base de Conhecimento / Artigos com busca, categorias, tags e uploads (`Knowledge.tsx`).
- [x] Modelar e integrar Ferramentas Internas e Executáveis com download direto (`Tools.tsx`).
- [x] Modelar e integrar Links Úteis e Atalhos com favoritos e categorização (`Links.tsx`).
- [x] Modelar e integrar Repositório de Arquivos com filtros por tipo, tamanho e downloads reais (`Files.tsx`).

### Fase 7: Painel Administrativo, Gestão de Acessos e Parametrizações Globais (Concluída)
- [x] **Gestão Completa de Usuários e Equipe (`Users.tsx`):** CRUD real integrado à API, modais de cadastro/edição. Inclusão da flag `isAdmin` isolada do cargo. Política de Senha Provisória e tela de "Primeiro Acesso".
- [x] **Controle de Acesso Granular e RBAC Dinâmico:** Matriz visual de permissões por papel, middleware de autorização no Backend e hooks de permissão no Frontend.
- [x] **Central de Cadastros Híbrida / Tabelas Auxiliares:** Gestão administrativa completa de Filiais (`Branch`), Categorias de Inventário, Categorias de Senhas, Tipos de IP, etc., mantendo a capacidade de criação inline nos modais originais.
- [x] **Parametrizações Globais do Sistema (`Settings.tsx`):**
  - **Identidade da Empresa:** Nome da Empresa, E-mail padrão de Suporte, Ramal/Telefone de TI, Logo/Favicon.
  - **Segurança e Sessão:** Timeout de Sessão / Expiração de JWT, Tamanho mínimo de senha, Bloqueio temporário.
  - **Políticas de Comunicação:** Expiração padrão de Avisos, Tempo de retenção do histórico, Expiração de Recados Efêmeros.
  - **Automação de Dispositivos:** Vínculo das categorias de móveis ao inventário, Alerta de Estoque Mínimo.
  - **Políticas de Uploads:** Limite máximo (MB) e extensões bloqueadas/permitidas.
  - **Diagnóstico:** Painel de saúde do banco de dados e uso de disco.
- [x] **Estratégia Global de Cache e Reatividade:**
  - **Cache no Backend (`node-cache`):** Manter configurações e tabelas base em memória RAM para zerar tráfego no PostgreSQL.
  - **Cache Atômico no Frontend (`atomicCache` / `@tanstack/react-query`):** Atualizações instantâneas sem reload da página.

### Fase 8: Módulos Estratégicos e Polimento Avançado (Concluída)
- [x] **Sistema de Termos de Responsabilidade e Posse (STRS Integrado):**
  - Ciclo de vida completo de termos (`ACTIVE`, `RETURNED`), chancela eletrônica com validade jurídica interna, checklists de acessórios e histórico.
  - Layout formal com as 3 marcas do **Grupo Serrana** (Serrana Distribuidora, Decvet e Thenda).
  - RBAC vinculado ao inventário para emissão, baixa, edição e exclusão.
- [x] **Controle de Custódia Nominal e Saídas ("Em Uso"):**
  - Alocações nominais (`InventoryAllocation`), histórico de responsáveis, devoluções parciais/totais com reporte de avarias.
- [x] **Geração de Relatórios Formais (PDF e Excel):**
  - Exportador client-side para Inventário, Celulares, Coletores e Notebooks com filtros dinâmicos e abas de detalhamento.
- [x] **Máscaras de Entrada Universais e Validações Rígidas (Frontend & Backend):**
  - Validações de CPF com cálculo de dígitos verificadores, telefone/ramal, moeda (BRL), numéricos estritos, IPv4 e MAC.
- [x] **Build Unificado:** Backend preparado para servir a SPA estática do Frontend na mesma porta com suporte a SPA routing (`index.html`).

### Fase 9: Deploy em Produção, Release e Lançamento Oficial (Próximos Passos)
- [ ] Checklist final de variáveis de ambiente (`.env`) em produção no Windows Server.
- [ ] Execução dos scripts de build de produção (`npm run build`).
- [ ] Instalação como Serviço do Windows via PM2 (`install-service.bat`).
- [ ] Merge da branch `develop` para `main` e criação da tag de release `v1.0.0`.
- [ ] Transição/virada de chave oficial e desativação das planilhas/ferramentas legadas.
