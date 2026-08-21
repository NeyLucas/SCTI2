# SCTI - Sistema de Controle de Tarefas e Interações

O SCTI é uma aplicação robusta Full-Stack composta por um Frontend em React (Vite) e um Backend em Node.js (Express) conectado a um banco de dados PostgreSQL via Prisma ORM.

Este guia fornecerá um passo a passo detalhado para instalar, configurar e rodar o projeto em ambientes **Windows** e **Linux**, além de explicar como rodar a infraestrutura de Banco de Dados de forma conteinerizada (via Docker) ou nativa.

---

## 🛠️ Pré-requisitos

Antes de iniciar, você precisará ter instalado na sua máquina (seja Windows ou Linux):

1. **Node.js** (Versão 18 ou superior) - [Download Node.js](https://nodejs.org/)
2. **Git** - Para clonar o repositório.
3. **Docker e Docker Compose** *(Recomendado)* - Para rodar o banco de dados sem precisar instalar o PostgreSQL no sistema.
   - *Se não quiser usar Docker, instale o **PostgreSQL** nativamente no seu sistema operacional.*

---

## ⚙️ 1. Configurando as Variáveis de Ambiente (.env)

O sistema requer chaves de segurança e credenciais de banco de dados para funcionar. 

1. Acesse a pasta `Backend/` e crie um arquivo chamado `.env`.
2. Preencha este arquivo com as seguintes variáveis obrigatórias:

```env
# URL de conexão com o banco de dados (Ajuste o usuário, senha e porta se necessário)
DATABASE_URL="postgresql://scti_admin:admin@localhost:5432/scti_db?schema=public"

# Porta onde o servidor Node.js irá rodar
PORT=3000

# Chave secreta de autenticação JWT (Não compartilhe esta chave no ambiente de Produção)
JWT_SECRET="insira-sua-chave-secreta-forte-aqui-ou-gere-uma-nova"
```

> **Dica:** Caso vá usar o **Docker** para o banco de dados, crie também um arquivo `.env` na **Raiz do Projeto** para alimentar o `compose.yaml`:
> ```env
> POSTGRES_USER=scti_admin
> POSTGRES_PASSWORD=admin
> POSTGRES_DB=scti_db
> ```

---

## 🗄️ 2. Subindo o Banco de Dados

Existem duas formas de rodar o banco de dados PostgreSQL. Escolha apenas **UMA** delas:

### Opção A: Usando Docker (Recomendado e mais fácil)
Esta opção funciona exatamente igual no Windows e no Linux. O Docker irá isolar e gerenciar o banco para você.

1. Abra o terminal na raiz do projeto.
2. Execute o comando para baixar e subir o banco em background:
   ```bash
   docker compose up -d
   ```
3. O banco de dados estará rodando na porta `5432` automaticamente.

### Opção B: Instalação Nativa (Sem Docker)
Se você estiver em um Windows Server sem suporte a Docker ou preferir instalar manualmente:

**No Windows:**
1. Baixe o instalador no site oficial do PostgreSQL.
2. Siga o *Wizard* de instalação e defina uma senha para o superusuário (`postgres`).
3. Abra o programa **pgAdmin** ou o **SQL Shell (psql)** e crie um banco de dados chamado `scti_db` e um usuário conforme colocado no seu `.env`.

**No Linux (Ubuntu/Debian):**
1. Instale o pacote:
   ```bash
   sudo apt update
   sudo apt install postgresql postgresql-contrib
   ```
2. Acesse o usuário postgres e crie o banco/usuário:
   ```bash
   sudo -u postgres psql
   CREATE DATABASE scti_db;
   CREATE USER scti_admin WITH ENCRYPTED PASSWORD 'admin';
   GRANT ALL PRIVILEGES ON DATABASE scti_db TO scti_admin;
   \q
   ```

---

## 🚀 3. Rodando a Aplicação (Passo a Passo)

Agora que o banco de dados está rodando, vamos iniciar a aplicação. O processo é o mesmo para Windows e Linux, variando apenas o terminal utilizado (Powershell/CMD no Windows vs Bash/Zsh no Linux).

### 3.1. Instalando Dependências e Preparando o Banco

Abra o terminal na **raiz do projeto** e instale todas as dependências de uma vez:

```bash
npm run install:all
```

**Preparando o Banco de Dados (Backend):**
Ainda no terminal, entre na pasta Backend e rode os comandos do Prisma para criar as tabelas e inserir os dados iniciais:
```bash
cd Backend

# Gerar o cliente do Prisma
npx prisma generate

# Rodar as migrações para criar as tabelas no banco de dados
npx prisma migrate dev

# Popular o banco com os dados e configurações iniciais (Seed)
npx prisma db seed
```

### 3.2. Iniciando os Servidores

Você pode iniciar o Backend e o Frontend juntos a partir da raiz do projeto.
Abra o terminal na **raiz do projeto (SCTI2)** e rode:

```bash
npm run dev
```
> O comando acima subirá tanto o Backend (na porta 3000) quanto o Frontend (disponível em `http://localhost:5173`).

---

## 🛠️ Comandos Úteis e Manutenção

- **Painel Visual do Banco de Dados:** 
  Para visualizar as tabelas de forma interativa, entre na pasta do backend e rode:
  ```bash
  cd Backend
  npx prisma studio
  ```
- **Parando o Docker (se usou a Opção A):**
  Na raiz do projeto:
  ```bash
  docker compose down
  ```

## 📝 Notas sobre Deploy em Produção (Windows Server)
Ao enviar para Produção em um **Windows Server**:
1. Não utilize `npm run dev`. O Frontend deve ser construído rodando `npm run build` na pasta `Frontend`. Os arquivos finais ficarão na pasta `dist/` e podem ser servidos por um NGINX, IIS, ou pelo próprio Express.
2. O Backend deve ser transpilado (`npx tsc`) e rodado através do arquivo gerado (`node dist/server.js`) utilizando um gerenciador de processos como o **PM2** para que ele não pare de funcionar quando você fechar o terminal do Windows Server.
