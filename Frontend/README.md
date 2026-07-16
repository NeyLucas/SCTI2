# SCTI - Serrana (Painel de TI)

Este é um projeto construído com React, TypeScript, Tailwind CSS e Vite. Abaixo, você encontrará um guia passo a passo sobre o que é necessário para rodar este projeto localmente na sua máquina.

## 🛠️ Pré-requisitos

Antes de começar, certifique-se de ter os seguintes softwares instalados na sua máquina:

1. **[Node.js](https://nodejs.org/pt-br/)**: A versão mínima recomendada é a 18.x ou superior. O Node.js já inclui o gerenciador de pacotes npm.
2. **[Git](https://git-scm.com/)**: Necessário para clonar o repositório, caso venha do GitHub/GitLab.
3. Um editor de código (IDE), sendo o **[Visual Studio Code](https://code.visualstudio.com/)** o mais recomendado.

## 🚀 Passo a passo para rodar localmente

Siga as instruções abaixo para instalar e executar o projeto em sua máquina:

### 1. Clonar ou extrair o repositório
Se você tiver o projeto hospedado em um repositório, abra o seu terminal e clone-o:
```bash
git clone <URL_DO_SEU_REPOSITORIO>
```
*(Se você baixou os arquivos como um `.zip`, basta extraí-los em uma pasta da sua preferência).*

### 2. Acessar a pasta do projeto
No terminal, navegue até a raiz da pasta do projeto:
```bash
cd <NOME_DA_PASTA_DO_PROJETO>
```

### 3. Instalar as dependências
Agora, você precisa baixar e instalar todas as bibliotecas necessárias para o projeto funcionar. Execute o comando:
```bash
npm install
```
*(Esse processo pode demorar alguns segundos ou minutos, dependendo da sua conexão com a internet).*

### 4. Executar o projeto
Com tudo instalado, inicie o servidor de desenvolvimento:
```bash
npm run dev
```

### 5. Acessar no navegador
Após executar o comando acima, o terminal mostrará um endereço local (geralmente `http://localhost:3000` ou `http://localhost:5173`).
Abra seu navegador de preferência, digite esse endereço e você verá a aplicação do SCTI rodando perfeitamente!

## 📦 Scripts Disponíveis (npm scripts)

Dentro do diretório do projeto, você pode rodar os seguintes comandos:

- `npm run dev`: Roda a aplicação em modo de desenvolvimento.
- `npm run build`: Compila e otimiza a aplicação para produção, gerando os arquivos na pasta `dist`.
- `npm run preview`: Inicia um servidor web local rápido para que você possa visualizar e testar o build gerado para produção.
- `npm run lint`: Executa a validação de tipagem de código do TypeScript.

## 🧩 Principais Tecnologias Utilizadas

- **[React](https://react.dev/)**: Biblioteca JavaScript para criação de interfaces de usuário.
- **[Vite](https://vitejs.dev/)**: Ferramenta de build super rápida que serve o código em desenvolvimento.
- **[Tailwind CSS](https://tailwindcss.com/)**: Framework CSS de utilitários para estilização rápida.
- **[TypeScript](https://www.typescriptlang.org/)**: JavaScript com tipagem estática.
- **[Framer Motion](https://motion.dev/)**: Biblioteca de animações fluídas.
- **[Lucide React](https://lucide.dev/)**: Pacote de ícones minimalistas.
- **[Zustand](https://zustand-demo.pmnd.rs/)**: Gerenciamento de estado (Store) leve e simples.
- **[React Router Dom](https://reactrouter.com/)**: Roteamento entre páginas e views (Dashboard, Recados, etc).
