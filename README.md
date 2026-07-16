# SCTI 2 - Serrana Distribuidora

Sistema para organização e controle da equipe de TI da Serrana Distribuidora.

## Arquitetura do Sistema

- **Frontend & Backend:** Node.js, NPM, React, TypeScript, Vite e Express.js (API REST e WebSockets para tempo real), com Prisma ORM.
- **Banco de Dados:** PostgreSQL.
- **Armazenamento de Arquivos:** Sistema de arquivos local (arquivos físicos são salvos em pasta, o banco guarda apenas o link/caminho).

## Requisitos de Ambiente (Linux - Bazzite)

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
Para rodar o banco de dados de forma simples e persistente, criamos um arquivo `compose.yaml`. Basta usar o Podman Compose (ou Docker Compose) no host do Bazzite:

```bash
# Iniciar o banco de dados em background
podman-compose up -d
# (ou docker-compose up -d)
```

Para visualizar e gerenciar o banco de dados, recomendamos a utilização do **DBeaver** (pode ser instalado via Flatpak na loja de aplicativos do Bazzite).

**Credenciais do Banco:**
- **Host:** `localhost`
- **Porta:** `5432`
- **Usuário:** `admin`
- **Senha:** `admin`
- **Database:** `scti`

### 4. Pasta de Uploads (Desenvolvimento)
Como decidimos armazenar os uploads fisicamente no disco e não no banco, você precisará ter um diretório local para simular a pasta de produção. Você pode criá-la agora na raiz do projeto:

```bash
mkdir uploads
```
