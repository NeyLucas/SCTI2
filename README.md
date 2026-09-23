# SCTI - Sistema de Controle da TI

O **SCTI** (Sistema de Controle da TI) é uma plataforma Full-Stack corporativa desenvolvida para centralizar a gestão de ativos, controle patrimonial, chamados, termos de posse e processos operacionais da equipe de Tecnologia da Informação do **Grupo Serrana**.

---

## ✨ Funcionalidades

- **Gestão de Ativos & Inventário:** Controle de estoque geral (`Total`, `Disponível`, `Disp. c/ Avaria`, `Em Uso`), movimentações e custódia nominal com histórico de devoluções.
- **Controle Específico de Dispositivos:** Módulos dedicados para Celulares & Tablets, Coletores de Dados e Computadores/Notebooks sincronizados com o inventário.
- **Termos de Responsabilidade e Posse (STRS Integrado):** Emissão automática de termos com chancela eletrônica de fé pública da TI, validação por código de autenticidade, checklist de acessórios e layout formal.
- **Relatórios Corporativos:** Exportação instantânea em PDF e planilhas Excel (.xlsx) com filtros dinâmicos de filial, status e categoria.
- **Comunicação em Tempo Real:** Mural de Avisos corporativo e Chat de Recados (efêmero) com WebSockets.
- **Produtividade & Operações:** Gestão de Tarefas em formato Kanban, prazos SLA e mural de Lembretes.
- **Recursos de Infraestrutura:** Gestão de Senhas Seguras (criptografia AES-256), Endereços IP e MACs, Wi-Fi e Recursos de Rede.
- **Base de Conhecimento & Repositório:** Documentação técnica com editor Rich Text, atalhos úteis, ferramentas internas para download e repositório de arquivos.
- **Administração & Segurança:** Controle de Acesso Baseado em Papéis (RBAC Dinâmico), gestão de filiais e parâmetros do sistema.

---

## 🛠️ Tecnologias

- **Frontend:** React 19, TypeScript, Vite, TailwindCSS, Radix UI, TanStack Query, Framer Motion, Lucide Icons, jsPDF, ExcelJS.
- **Backend:** Node.js, Express, TypeScript, Prisma ORM, PostgreSQL, Socket.io, Node-Cache, Multer, Zod, Helmet, BCrypt, JWT.

---

## 🚀 Como Rodar o Projeto Localmente

### 1. Pré-requisitos
- [Node.js](https://nodejs.org/) (v20 LTS ou superior)
- [Git](https://git-scm.com/)
- [Docker](https://www.docker.com/) e Docker Compose *(Opcional, para rodar o PostgreSQL de forma rápida)* ou uma instância do PostgreSQL instalada.

### 2. Clonar o Repositório e Instalar Dependências
```bash
git clone https://github.com/seu-usuario/scti.git
cd scti

# Instala as dependências da raiz, do Backend e do Frontend
npm run install:all
```

### 3. Configurar as Variáveis de Ambiente
Acesse a pasta `Backend/` e crie um arquivo `.env`:

```env
PORT=3000
DATABASE_URL="postgresql://scti_admin:admin@localhost:5432/scti_db?schema=public"
JWT_SECRET="sua-chave-secreta-jwt-aqui"
ENCRYPTION_KEY="sua-chave-de-criptografia-aes256-aqui"
```

> 💡 *Dica:* Para gerar chaves criptográficas seguras, execute no terminal:  
> `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

### 4. Subir o Banco de Dados

**Via Docker (Recomendado):**
Crie um arquivo `.env` na raiz do projeto contendo as credenciais do banco:
```env
POSTGRES_USER=scti_admin
POSTGRES_PASSWORD=admin
POSTGRES_DB=scti_db
```
Em seguida, execute:
```bash
docker compose up -d
```

**Via PostgreSQL Nativo:**  
Basta criar uma base de dados vazia chamada `scti_db` no seu PostgreSQL e apontar a `DATABASE_URL` no `Backend/.env`.

### 5. Executar as Migrações e Inicializar os Dados (Seed)
Acesse a pasta `Backend/`:
```bash
cd Backend

# Gera o cliente do Prisma
npx prisma generate

# Executa as migrações para criar as tabelas
npx prisma migrate dev

# Popula o banco com as configurações base, RBAC e categorias iniciais
npx prisma db seed
```

### 6. Iniciar a Aplicação em Modo Desenvolvimento
Volte para a **raiz do projeto** e execute:
```bash
npm run dev
```

- **Frontend:** [http://localhost:5173](http://localhost:5173)
- **Backend API:** [http://localhost:3000](http://localhost:3000)

> Ao acessar pela primeira vez, o sistema detectará o banco novo e abrirá o assistente em `/setup` para criar o primeiro usuário Administrador Geral.

---

## 📜 Scripts Disponíveis

| Comando | Descrição |
| :--- | :--- |
| `npm run dev` | Inicia o Frontend e o Backend simultaneamente em desenvolvimento com hot-reload. |
| `npm run build` | Compila o Frontend (Vite) e o Backend (TypeScript) para produção. |
| `npm run start` | Inicia o servidor unificado em produção (serve a API e a SPA do React). |
| `npm run install:all` | Instala as dependências de todos os pacotes (Raiz, Backend e Frontend). |
| `npm run db:studio` | Abre o Prisma Studio para visualização interativa do banco de dados. |

---

## 📁 Estrutura de Pastas

```text
├── Backend/                 # Servidor Express, Prisma ORM, WebSockets e APIs
│   ├── prisma/              # Modelagem do banco, migrações e seed
│   ├── src/                 # Controllers, middlewares, rotas e serviços
│   └── uploads/             # Diretório de armazenamento físico de arquivos
├── Frontend/                # Aplicação cliente React (Vite)
│   ├── src/                 # Componentes, páginas, contextos e hooks
│   └── public/              # Ativos estáticos e logotipos oficiais
├── docker-compose.yaml      # Configuração do PostgreSQL conteinerizado
└── package.json             # Scripts unificados de orquestração do projeto
```

---

## 📄 Licença

Este projeto é de uso interno e exclusivo da equipe de Tecnologia da Informação do **Grupo Serrana**.
