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

> **Aviso ao Agente:** Todo novo framework inserido, regra de linting peculiar ou padrão arquitetural diferente adotado durante o desenvolvimento, deverá ser documentado aqui.
