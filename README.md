# SCTI - Sistema de Controle da TI

O **SCTI** (Sistema de Controle da TI) é uma plataforma corporativa Full-Stack moderna e robusta desenvolvida para organizar, controlar e centralizar todas as rotinas, ativos e processos do Departamento de Tecnologia da Informação do **Grupo Serrana** (Serrana Distribuidora, Decvet e Thenda).

---

## 🚀 Principais Módulos do Sistema

- **Painel & Produtividade:** Dashboard com métricas em tempo real, gestão de Chamados e Tarefas (Kanban) e Lembretes com notificações.
- **Comunicação em Tempo Real:** Mural de Avisos corporativo e Chat de Recados (efêmero) com WebSockets (`socket.io`).
- **Gestão de Ativos & Patrimônio:**
  - **Inventário Geral:** Controle de estoque (`Total`, `Disponível`, `Disp. c/ Avaria`, `Em Uso`) e controle de custódia nominal (saídas e devoluções com reporte de avarias).
  - **Módulos de Controle Específico:** Celulares & Tablets, Coletores de Dados e Computadores/Notebooks, com sincronização granular de saldo no inventário.
- **Termos de Responsabilidade e Posse (STRS Integrado):** Emissão automática, ciclo de vida (`ACTIVE`, `RETURNED`), chancela eletrônica de fé pública da TI com código de autenticidade único, checklists de acessórios e layout formal com as marcas do Grupo Serrana.
- **Relatórios Corporativos:** Exportação instantânea em PDF Executivo e planilhas Excel (.xlsx) para inventário e controles de dispositivos.
- **Recursos de Infraestrutura:** Gestão de Senhas Seguras (criptografia AES-256), Endereços IP e MACs, Redes Wi-Fi e Recursos de Rede (servidores, impressoras, switches, VMs).
- **Repositório & Documentação:** Base de Conhecimento com editor Rich Text moderno, Atalhos & Links Úteis, Repositório de Arquivos e Ferramentas/Utilitários com download direto.
- **Administração & Segurança:** Controle de Acesso Baseado em Papéis (RBAC Dinâmico), Gestão de Filiais, Parâmetros Globais, Logs e Auditoria.

---

## 🛠️ Tecnologias Utilizadas

- **Frontend:** React 19, TypeScript, Vite, TailwindCSS, Radix UI, TanStack Query (React Query), Framer Motion, Lucide Icons, jsPDF, ExcelJS.
- **Backend:** Node.js, Express, TypeScript, Prisma ORM, PostgreSQL, Socket.io (WebSockets), Node-Cache, Multer, Zod, Helmet, BCrypt, JSON Web Token (JWT).
- **Serviço de Produção:** PM2 (registrado como Serviço nativo do Windows).

---

## 📋 Pré-requisitos

Antes de iniciar, certifique-se de ter instalado:

1. **Node.js** (Versão 20 LTS ou 22 LTS recomendada) - [Download Node.js](https://nodejs.org/)
2. **Git** - Para clonagem e versionamento do repositório.
3. **PostgreSQL** (Versão 14 ou superior):
   - Pode ser executado de forma conteinerizada via **Docker / Podman** (recomendado para desenvolvimento local).
   - Ou instalado nativamente no servidor/máquina local.

---

## ⚙️ 1. Configuração das Variáveis de Ambiente (.env)

O sistema requer credenciais de banco de dados e chaves criptográficas para garantir a segurança dos dados.

### 1.1. Backend (`Backend/.env`)
Acesse a pasta `Backend/` e crie o arquivo `.env` com as seguintes variáveis:

```env
# Porta onde o servidor Node.js irá rodar (pode ser qualquer porta livre, ex: 3000, 4000, 8080)
PORT=3000

# String de conexão com o PostgreSQL
DATABASE_URL="postgresql://scti_admin:admin@localhost:5432/scti_db?schema=public"

# Chave secreta de autenticação JWT
JWT_SECRET="insira-sua-chave-secreta-jwt-aqui"

# Chave de 32 bytes para criptografia AES-256 do módulo de Senhas Seguras
ENCRYPTION_KEY="insira-sua-chave-de-criptografia-aqui"
```

> 💡 **Como gerar chaves seguras rapidamente:**  
> Abra o terminal e execute o comando abaixo duas vezes (uma para `JWT_SECRET` e outra para `ENCRYPTION_KEY`):
> ```bash
> node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
> ```

### 1.2. Docker (Opcional - Apenas se for subir o banco via Docker em dev)
Caso utilize Docker para rodar o PostgreSQL localmente, crie um arquivo `.env` na **raiz do projeto**:
```env
POSTGRES_USER=scti_admin
POSTGRES_PASSWORD=admin
POSTGRES_DB=scti_db
```

---

## 🗄️ 2. Subindo o Banco de Dados (PostgreSQL)

Escolha **UMA** das opções abaixo:

### Opção A: Usando Docker (Recomendado para Desenvolvimento Local)
Na raiz do projeto, execute:
```bash
docker compose up -d
```
O PostgreSQL será inicializado na porta padrão `5432`.

### Opção B: PostgreSQL Nativo ou Servidor Compartilhado (Produção)
Se estiver utilizando uma instância existente do PostgreSQL no servidor:

Abra o **pgAdmin** ou o terminal `psql` como superusuário e execute:
```sql
-- 1. Cria usuário dedicado da aplicação
CREATE USER scti_admin WITH PASSWORD 'SuaSenhaForteAqui!';

-- 2. Cria banco de dados dedicado com isolamento total
CREATE DATABASE scti_db OWNER scti_admin;

-- 3. Concede permissões completas
GRANT ALL PRIVILEGES ON DATABASE scti_db TO scti_admin;
```

> 🛡️ **PostgreSQL Compartilhado com outras aplicações:**  
> O uso de um banco de dados dedicado (`scti_db`) garante que nenhuma tabela, trigger ou schema existente de outras aplicações da empresa seja afetado. Se a empresa exigir um único banco com schema isolado, basta indicar `?schema=scti` na variável `DATABASE_URL`.

---

## 📦 3. Instalação das Dependências e Inicialização do Banco

### 3.1. Instalar dependências (Comando único na raiz)
Abra o terminal na **raiz do projeto** e instale as dependências da raiz, do Backend e do Frontend:
```bash
npm run install:all
```

### 3.2. Preparar e Popular o Banco de Dados
Acesse a pasta `Backend/` e execute as migrações e o seed inicial:
```bash
cd Backend

# 1. Gerar o cliente TypeScript do Prisma
npx prisma generate

# 2. Criar as tabelas no banco de dados:
# Em ambiente de DESENVOLVIMENTO:
npx prisma migrate dev

# Em ambiente de PRODUÇÃO:
npx prisma migrate deploy

# 3. Inserir dados base essenciais (Filiais, Categorias, RBAC, Configurações):
npx prisma db seed
```

> ⚠️ **Atenção:** O comando `npx prisma db seed` é fundamental na primeira execução, pois cria a matriz padrão de permissões (RBAC), categorias de inventário e parâmetros da empresa.

---

## 💻 4. Executando a Aplicação

### 4.1. Modo Desenvolvimento (Com Hot-Reload)
Na **raiz do projeto**, execute:
```bash
npm run dev
```
O comando iniciará simultaneamente:
- **Backend API & WebSockets:** `http://localhost:3000`
- **Frontend (Vite):** `http://localhost:5173`

Acesse `http://localhost:5173` no navegador.

---

### 4.2. Modo Produção (Servidor Unificado)
Em produção, o Backend compila para JavaScript e **serve diretamente os arquivos estáticos compilados do React na mesma porta**. Não é necessário rodar o Vite em produção!

1. Na **raiz do projeto**, gere o pacote de produção:
   ```bash
   npm run build
   ```
   *(Gera o bundle do React em `Frontend/dist` e compila o Node.js em `Backend/dist`).*

2. Inicie o servidor unificado:
   ```bash
   npm run start
   ```
   *(O sistema estará acessível diretamente na porta configurada, por exemplo: `http://localhost:3000` ou pelo IP da rede `http://<IP_DO_SERVIDOR>:3000`).*

---

## 👤 5. Primeiro Acesso e Cadastro do Administrador Geral

Ao acessar o SCTI pela primeira vez após criar o banco de dados:

1. O sistema detectará automaticamente que o banco está vazio (`User.count() === 0`) e redirecionará para a tela de boas-vindas:
   ```text
   http://<HOST>:<PORTA>/setup
   ```
2. Informe o **Nome**, **E-mail corporativo** e a **Senha** do Administrador Geral.
3. Ao concluir, o usuário root com perfil `ADMIN` e privilégios totais será criado e o login será efetuado automaticamente.
4. A rota `/setup` é permanentemente bloqueada após a criação do primeiro administrador para impedir cadastros não autorizados.

---

## 🖥️ 6. Instalação como Serviço do Windows (Windows Server / PM2)

Para garantir que o SCTI continue rodando em segundo plano no servidor após fechar o terminal e reinicie automaticamente junto com o Windows:

1. Abra o PowerShell como **Administrador** no servidor e navegue até a pasta `Backend`:
   ```powershell
   cd C:\SCTI\Backend
   ```
2. Execute o instalador automatizado:
   ```powershell
   .\install-service.bat
   ```
3. O script registrará o serviço **`SCTI_Service`** no gerenciador de serviços do Windows (`services.msc`).

### Comandos úteis do PM2:
```powershell
# Verificar status e consumo de recursos
pm2 status

# Visualizar logs em tempo real
pm2 logs SCTI-Backend

# Reiniciar a aplicação
pm2 restart SCTI-Backend
```

---

## 🔒 7. Liberação da Porta no Firewall do Windows (LAN)

Para permitir que outros computadores da rede local acessem o SCTI:

Execute no **PowerShell como Administrador** no servidor (ajuste a porta se tiver configurado outra no `.env`):
```powershell
New-NetFirewallRule -DisplayName "SCTI - Porta 3000 (LAN)" -Direction Inbound -LocalPort 3000 -Protocol TCP -Action Allow
```

---

## 🛠️ Comandos Úteis e Manutenção

| Comando | Onde Executar | Descrição |
| :--- | :--- | :--- |
| `npm run dev` | Raiz | Inicia Backend e Frontend simultaneamente em modo desenvolvimento. |
| `npm run build` | Raiz | Compila Frontend (Vite) e Backend (TypeScript) para produção. |
| `npm run start` | Raiz | Inicia o servidor unificado em modo produção. |
| `npm run install:all` | Raiz | Instala as dependências de todos os módulos do projeto. |
| `npm run db:studio` | Raiz ou Backend | Abre o Prisma Studio no navegador para inspeção visual do banco de dados. |
| `npx prisma migrate dev` | `Backend/` | Cria e aplica novas migrações no banco durante o desenvolvimento. |
| `npx prisma migrate deploy` | `Backend/` | Aplica migrações pendentes em ambiente de produção. |
| `npx prisma db seed` | `Backend/` | Popula o banco com os registros e configurações padrão. |

---

## 💾 Rotina de Backup Recomendada

1. **Banco de Dados PostgreSQL:**
   ```cmd
   pg_dump -U scti_admin -d scti_db -F c -b -v -f "D:\Backups\SCTI\scti_%date:~-4,4%%date:~-7,2%%date:~-10,2%.dump"
   ```
2. **Anexos e Arquivos Físicos:**
   Inclua o diretório `Backend/uploads/` na rotina periódica de backup do servidor.
