# SCTI 2 - Serrana Distribuidora

Sistema para organização e controle da equipe de TI da Serrana Distribuidora.

## Arquitetura do Sistema

- **Frontend & Backend:** Node.js, NPM, React, TypeScript, Vite e Express.js (API REST e WebSockets para tempo real), com Prisma ORM.
- **Banco de Dados:** PostgreSQL.
- **Armazenamento de Arquivos:** Sistema de arquivos local (arquivos físicos são salvos em pasta, o banco guarda apenas o link/caminho).

## Requisitos de Ambiente (Linux - Bazzite)

> **Nota para Windows Server / Windows 10/11:** Pule para a seção de Windows logo abaixo se for rodar o ambiente no seu trabalho.

O projeto será desenvolvido utilizando um ambiente Linux com Bazzite OS (Imutável). Para não poluir o sistema base, utilizaremos contêineres e Distrobox.

### 1. Distrobox
Recomendamos criar uma box baseada no Ubuntu 24.04, que possui pacotes estáveis e atualizados.

```bash
# Criar a distrobox
distrobox create --name scti-dev --image ubuntu:24.04

# Entrar na distrobox
distrobox enter scti-dev
```

### 2. Ferramentas Necessárias dentro do Distrobox
Dentro da sua distrobox, instale as seguintes ferramentas:

```bash
# Atualizar repositórios
sudo apt update && sudo apt upgrade -y

# Instalar Git e Curl
sudo apt install git curl -y

# Instalar Node.js (via NVM recomendado)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
source ~/.bashrc
nvm install 20
nvm use 20
```

### 3. Banco de Dados (PostgreSQL via Compose)
Para rodar o banco de dados de forma simples e segura, criamos um arquivo `compose.yaml`. Por segurança, as credenciais não ficam mais no código.

1. Faça uma cópia do arquivo `.env.example` renomeando-o para `.env` na raiz do projeto.
2. Troque a senha lá dentro para algo seguro.
3. Suba o banco (o Compose vai ler o `.env` automaticamente):

```bash
# Iniciar o banco de dados em background
podman-compose up -d
# (ou docker-compose up -d)
```

Para visualizar e gerenciar o banco de dados, recomendamos a utilização do **DBeaver** (conecte no `localhost:5432` usando as credenciais que você colocou no arquivo `.env`).

## Requisitos de Ambiente (Windows - Trabalho)

Para rodar este mesmo ambiente no Windows Server ou Windows da sua empresa, o processo é bem semelhante e ainda mais fácil usando as ferramentas oficiais:

### 1. Node.js
Baixe o instalador oficial do Node.js (versão 20 LTS) diretamente do site [nodejs.org](https://nodejs.org). Instale-o normalmente (Next, Next, Install). Isso também instalará o `npm`.

### 2. Banco de Dados
A maneira mais recomendada para Windows (sem Docker) é:
- Baixar o instalador oficial do [PostgreSQL para Windows](https://www.postgresql.org/download/windows/).
- Durante a instalação, ele pedirá para definir a senha do superusuário (`postgres`). Anote-a bem.
- **DBeaver:** Baixe o instalador do [DBeaver](https://dbeaver.io/) para gerenciar seu banco graficamente.
- Abra o DBeaver, conecte-se no PostgreSQL e crie um banco chamado `scti_db`.

*(Alternativa com Docker)*: Se o Windows tiver Docker Desktop instalado, você só precisa renomear o `.env.example` para `.env` e rodar `docker-compose up -d` no PowerShell/CMD, igualzinho no Linux.

### 3. Repositório e Variáveis
Após clonar o repositório pelo Git:
- Crie a pasta `uploads` na raiz do projeto: `mkdir uploads`
- Copie `.env.example` para `.env` e ajuste com as senhas que você configurou no Postgres.

### 4. Pasta de Uploads (Desenvolvimento)
Como decidimos armazenar os uploads fisicamente no disco e não no banco, você precisará ter um diretório local para simular a pasta de produção. Você pode criá-la agora na raiz do projeto:

```bash
mkdir uploads
```
