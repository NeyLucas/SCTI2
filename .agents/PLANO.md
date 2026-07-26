# SCTI 2: Cronograma e Módulos de Desenvolvimento

Este documento serve como nosso mapa principal do projeto. Trabalhamos iterativamente, construindo os módulos (Modelagem > Backend > Frontend > Integração) seguindo o planejamento abaixo.

### Fase 1: Fundação (Concluída)
- [x] **Auditoria do Frontend:** Analisar arquitetura, componentes e refatorar.
- [x] **Setup Base do Backend:** Inicializar o Node.js, Express, Prisma (PostgreSQL).

### Fase 2: Autenticação e Controle de Acesso (Concluída)
- [x] Autenticação e JWT.
- [x] Integração da página de Login.
- [x] Gestão de Usuários.

### Fase 3: Dashboard e Produtividade (Em Andamento)
- [x] Tarefas (Kanban, Solicitações, Histórico)
- [ ] Modelar e Integrar Lembretes (`Reminders.tsx`).
- [ ] Integrar as estatísticas gerais na tela principal (`Dashboard.tsx`).

### Fase 4: Comunicação (WebSockets)
- [ ] Instalar e configurar o `Socket.io` no Backend.
- [ ] Modelar as tabelas `Notice` (Avisos) e `Message` (Recados/Chat).
- [ ] Integrar a tela de Avisos (`Notices.tsx`).
- [ ] Integrar a tela de Recados (`Messages.tsx`) com WebSocket no React.

### Fase 5: Gestão de Recursos de TI (Core)
- [ ] Modelar e criar APIs para `Wifi`, `Password`, `IP`, `NetworkResource` e `Inventory`.
- [ ] Integrar a tela de Wi-Fi (`Wifi.tsx`).
- [ ] Integrar a tela de Senhas Seguras (`Passwords.tsx`).
- [ ] Integrar a tela de Gestão de IPs (`IPs.tsx`).
- [ ] Integrar a tela de Recursos de Rede (`Network.tsx`).
- [ ] Integrar a tela de Inventário (`Inventory.tsx`).

### Fase 6: Base de Conhecimento e Links Uteis
- [ ] Modelar e integrar artigos (`Knowledge.tsx`).
- [ ] Ferramentas e Links Rápidos (`Tools.tsx` e `Links.tsx`).
