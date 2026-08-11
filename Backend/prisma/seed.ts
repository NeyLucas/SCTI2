import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import dotenv from 'dotenv';

dotenv.config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  const hashedPassword = await bcrypt.hash('password123', 10);
  
  const admin = await prisma.user.upsert({
    where: { email: 'admin@serrana.com.br' },
    update: { isAdmin: true },
    create: {
      name: 'Administrador SCTI',
      email: 'admin@serrana.com.br',
      password: hashedPassword,
      role: 'ADMIN',
      isAdmin: true,
    },
  });

  const tech1 = await prisma.user.upsert({
    where: { email: 'joao.tecnico@serrana.com.br' },
    update: {},
    create: {
      name: 'João (Técnico)',
      email: 'joao.tecnico@serrana.com.br',
      password: hashedPassword,
      role: 'ASSISTENTE',
    },
  });

  const tech2 = await prisma.user.upsert({
    where: { email: 'maria.tecnica@serrana.com.br' },
    update: {},
    create: {
      name: 'Maria (Técnica)',
      email: 'maria.tecnica@serrana.com.br',
      password: hashedPassword,
      role: 'AUXILIAR',
    },
  });

  console.log({ admin, tech1, tech2 });

  // --- SEED PARA PAINEL ADMIN (Tabelas Auxiliares) ---
  const branch1 = await prisma.branch.upsert({
    where: { name: 'Matriz - São Paulo' },
    update: {},
    create: {
      name: 'Matriz - São Paulo',
    },
  });

  const pwdCategory1 = await prisma.passwordCategory.upsert({
    where: { id: 'cat-db' },
    update: {},
    create: {
      id: 'cat-db',
      name: 'Banco de Dados',
    },
  });

  const branch2 = await prisma.branch.upsert({
    where: { name: 'Filial - Rio de Janeiro' },
    update: {},
    create: { name: 'Filial - Rio de Janeiro' },
  });

  const ipType1 = await prisma.ipType.upsert({
    where: { name: 'Roteador' },
    update: {},
    create: { name: 'Roteador' },
  });
  const ipType2 = await prisma.ipType.upsert({
    where: { name: 'Impressora' },
    update: {},
    create: { name: 'Impressora' },
  });

  const invCat1 = await prisma.inventoryCategory.upsert({
    where: { name: 'Celular' },
    update: {},
    create: { name: 'Celular' },
  });
  const invCat2 = await prisma.inventoryCategory.upsert({
    where: { name: 'Tablet' },
    update: {},
    create: { name: 'Tablet' },
  });
  const invCat3 = await prisma.inventoryCategory.upsert({
    where: { name: 'Coletor' },
    update: {},
    create: { name: 'Coletor' },
  });

  // Task Priorities
  const tp1 = await prisma.taskPrioritySla.upsert({
    where: { name: 'Normal' },
    update: {},
    create: { name: 'Normal', color: '#10b981' },
  });
  const tp2 = await prisma.taskPrioritySla.upsert({
    where: { name: 'Alta' },
    update: {},
    create: { name: 'Alta', color: '#f59e0b' },
  });
  const tp3 = await prisma.taskPrioritySla.upsert({
    where: { name: 'Urgente' },
    update: {},
    create: { name: 'Urgente', color: '#ef4444' },
  });

  // Notice Priorities
  const np1 = await prisma.noticePriority.upsert({
    where: { name: 'Informativo' },
    update: {},
    create: { name: 'Informativo', color: '#3b82f6' },
  });
  const np2 = await prisma.noticePriority.upsert({
    where: { name: 'Atenção' },
    update: {},
    create: { name: 'Atenção', color: '#f59e0b' },
  });
  const np3 = await prisma.noticePriority.upsert({
    where: { name: 'Crítico' },
    update: {},
    create: { name: 'Crítico', color: '#ef4444' },
  });

  // --- SEED BASE DE CONHECIMENTO ---
  const knowCat1 = await prisma.knowledgeCategory.upsert({
    where: { name: 'Procedimentos (SOP)' },
    update: {},
    create: { name: 'Procedimentos (SOP)' },
  });

  const knowCat2 = await prisma.knowledgeCategory.upsert({
    where: { name: 'Sistemas & ERP' },
    update: {},
    create: { name: 'Sistemas & ERP' },
  });

  const knowCat3 = await prisma.knowledgeCategory.upsert({
    where: { name: 'Redes & Conectividade' },
    update: {},
    create: { name: 'Redes & Conectividade' },
  });

  const knowCat4 = await prisma.knowledgeCategory.upsert({
    where: { name: 'Hardware & Equipamentos' },
    update: {},
    create: { name: 'Hardware & Equipamentos' },
  });

  // Criar artigos de exemplo se não houver
  const articleCount = await prisma.knowledgeArticle.count();
  if (articleCount === 0) {
    await prisma.knowledgeArticle.create({
      data: {
        title: 'Procedimento para Integração de Novo Funcionário (Onboarding TI)',
        content: `# 1. Objetivo\nPadronizar a criação de contas, permissões de rede e entrega de equipamentos para novos colaboradores.\n\n## 2. Passo a Passo\n1. Criar usuário no Active Directory com o padrão nome.sobrenome.\n2. Adicionar aos grupos de segurança do setor correspondente.\n3. Criar caixa de e-mail corporativo no Google Workspace / Exchange.\n4. Configurar notebook ou desktop conforme inventário disponível.\n5. Preencher termo de entrega de equipamento.\n\n## 3. Checklist de Entrega\n- Usuário e senha temporária definidos\n- Acesso às pastas de rede configurado\n- Antivírus corporativo ativo e atualizado`,
        tags: ['Onboarding', 'AD', 'Procedimento', 'Novo Funcionário'],
        categoryId: knowCat1.id,
        authorId: admin.id,
        views: 14,
      }
    });

    await prisma.knowledgeArticle.create({
      data: {
        title: 'Resolução: Erro 403 e Bloqueio de Sessão no Portal ERP',
        content: `# 1. Sintoma\nUsuário recebe mensagem "403 Forbidden" ou "Sessão Expirada/Bloqueada" ao tentar autenticar no módulo de faturamento.\n\n## 2. Causa Raiz\nConexões órfãs no pool de sessões do servidor de aplicação ou cache corrompido no navegador.\n\n## 3. Procedimento de Correção\n1. Acessar o servidor de aplicação do ERP.\n2. Abrir o console de administração de sessões.\n3. Localizar o login do usuário e forçar o encerramento da sessão ativa.\n4. No computador do usuário, limpar cookies e cache do navegador (Ctrl + F5).\n5. Solicitar novo login.\n\n\`\`\`powershell\n# Comando para resetar cache DNS local se necessário:\nipconfig /flushdns\n\`\`\``,
        tags: ['ERP', 'Erro 403', 'Troubleshooting', 'Sistemas'],
        categoryId: knowCat2.id,
        authorId: tech1.id,
        views: 28,
      }
    });

    await prisma.knowledgeArticle.create({
      data: {
        title: 'Configuração de VPN Corporativa (FortiClient) no Windows 11',
        content: `# 1. Pré-requisitos\n- Instalador do FortiClient VPN atualizado\n- Credenciais de acesso remoto fornecidas pela gestão de TI\n- Autenticação em duas etapas (2FA) configurada no smartphone\n\n## 2. Instalação e Parâmetros\n1. Executar o instalador como Administrador.\n2. Na tela de conexões, clicar em "Configurar VPN".\n3. Tipo de Conexão: SSL-VPN.\n4. Nome da Conexão: VPN Matriz Serrana.\n5. Gateway Remoto: vpn.serrana.com.br, Porta: 10443.\n6. Salvar e conectar informando usuário e token MFA.`,
        tags: ['VPN', 'Fortinet', 'Acesso Remoto', 'Segurança'],
        categoryId: knowCat3.id,
        authorId: tech2.id,
        views: 42,
      }
    });
  }

  // --- SEED LINKS ÚTEIS ---
  const linkCount = await prisma.quickLink.count();
  if (linkCount === 0) {
    await prisma.quickLink.createMany({
      data: [
        {
          title: 'Zabbix - Monitoramento de Ativos & Servidores',
          url: 'http://zabbix.interno.serrana',
          category: 'Monitoramento',
          description: 'Painel de alarmes, consumo de CPU/Memória e status de links de internet.',
          isFavorite: true,
        },
        {
          title: 'Proxmox Virtual Environment (Cluster)',
          url: 'https://192.168.0.5:8006',
          category: 'Infraestrutura',
          description: 'Gerenciador de máquinas virtuais e containers LXC do datacenter.',
          isFavorite: true,
        },
        {
          title: 'GLPI - Gestão de Chamados e Tickets',
          url: 'http://suporte.serrana.com.br',
          category: 'Atendimento',
          description: 'Central de chamados e solicitações dos colaboradores da empresa.',
          isFavorite: false,
        },
        {
          title: 'Portal do Roteador Borda (MikroTik / Fortinet)',
          url: 'https://192.168.0.1:8443',
          category: 'Redes',
          description: 'Configuração de firewall, regras de NAT, rotas BGP e VPNs.',
          isFavorite: true,
        },
        {
          title: 'Documentação Oficial do Fornecedor ERP',
          url: 'https://wiki.erp-provider.com',
          category: 'Sistemas',
          description: 'Manuais técnicos de APIs, dicionário de dados e módulos fiscais.',
          isFavorite: false,
        },
      ],
    });
  }

  // --- SEED FERRAMENTAS INTERNAS ---
  const toolCount = await prisma.internalTool.count();
  if (toolCount === 0) {
    await prisma.internalTool.createMany({
      data: [
        {
          name: 'AnyDesk Corporativo',
          description: 'Cliente de suporte remoto seguro para atendimento rápido a estações de trabalho.',
          category: 'Acesso Remoto',
          version: '8.0.1',
          externalUrl: 'https://anydesk.com/pt/downloads/windows',
        },
        {
          name: 'PuTTY & KiTTY (SSH/Telnet)',
          description: 'Terminal leve e portátil para gerenciamento de switches, roteadores e servidores Linux.',
          category: 'Redes',
          version: '0.81',
          externalUrl: 'https://www.putty.org/',
        },
        {
          name: 'Advanced IP Scanner',
          description: 'Scanner de rede local para varredura rápida de portas, hostnames e endereços MAC.',
          category: 'Redes',
          version: '2.5.4',
          externalUrl: 'https://www.advanced-ip-scanner.com/br/',
        },
        {
          name: 'Wireshark Network Analyzer',
          description: 'Analisador de protocolos de rede e captura de pacotes para diagnóstico avançado.',
          category: 'Redes',
          version: '4.2.4',
          externalUrl: 'https://www.wireshark.org/download.html',
        },
        {
          name: '7-Zip Portable',
          description: 'Compactador e descompactador de arquivos de alto desempenho.',
          category: 'Utilitários',
          version: '24.05',
          externalUrl: 'https://www.7-zip.org/download.html',
        },
      ],
    });
  }

  // --- SEED REPOSITÓRIO DE ARQUIVOS ---
  const fileCount = await prisma.sharedFile.count();
  if (fileCount === 0) {
    await prisma.sharedFile.createMany({
      data: [
        {
          name: 'Manual_Telefonia_IP_Central_Grandstream.pdf',
          originalName: 'Manual_Telefonia_IP_Central_Grandstream.pdf',
          fileUrl: '/uploads/sample_manual_telefonia.pdf',
          fileSize: '2.4 MB',
          fileType: 'pdf',
          category: 'Manuais',
          description: 'Guia completo de configuração de ramais, rotas de saída e discagem rápida.',
          uploadedById: admin.id,
        },
        {
          name: 'script_rotina_backup_postgresql.ps1',
          originalName: 'script_rotina_backup_postgresql.ps1',
          fileUrl: '/uploads/sample_script_backup.ps1',
          fileSize: '18.5 KB',
          fileType: 'script',
          category: 'Scripts & Automação',
          description: 'Script do PowerShell para dump agendado com compactação 7z e rotação de 30 dias.',
          uploadedById: tech1.id,
        },
        {
          name: 'Topologia_Rede_Matriz_e_Filiais_2026.vsdx',
          originalName: 'Topologia_Rede_Matriz_e_Filiais_2026.vsdx',
          fileUrl: '/uploads/sample_topologia_rede.vsdx',
          fileSize: '5.1 MB',
          fileType: 'diagram',
          category: 'Documentação',
          description: 'Diagrama detalhado dos switches Core/Edge, VLANs (VLAN 10, 20, 30) e links MPLS.',
          uploadedById: admin.id,
        },
        {
          name: 'Identidade_Visual_Logotipos_Vetor.svg',
          originalName: 'Identidade_Visual_Logotipos_Vetor.svg',
          fileUrl: '/uploads/sample_logo.svg',
          fileSize: '1.2 MB',
          fileType: 'image',
          category: 'Assets & Mídia',
          description: 'Logos oficiais da Serrana para uso em assinaturas de e-mail e portais internos.',
          uploadedById: tech2.id,
        },
      ],
    });
  }

  // --- SEED CONFIGURAÇÕES & RBAC ---
  const defaultRbacMatrix = JSON.stringify({
    SUPERVISOR: { users: ["view"], settings: [] },
    ASSISTENTE: { users: ["view"], settings: [] },
    AUXILIAR: { users: [], settings: [] },
    ESTAGIARIO: { users: [], settings: [] },
    APRENDIZ: { users: [], settings: [] },
  });

  await prisma.appSetting.upsert({
    where: { key: 'RBAC_MATRIX' },
    update: {},
    create: {
      key: 'RBAC_MATRIX',
      value: defaultRbacMatrix,
      description: 'Matriz de permissões dinâmicas para controle de acesso (RBAC).'
    }
  });

  const taskPrio1 = await prisma.taskPrioritySla.upsert({ where: { name: 'Baixa (24h)' }, update: {}, create: { name: 'Baixa (24h)', color: '#10b981' } });
  const taskPrio2 = await prisma.taskPrioritySla.upsert({ where: { name: 'Média (12h)' }, update: {}, create: { name: 'Média (12h)', color: '#3b82f6' } });
  const taskPrio3 = await prisma.taskPrioritySla.upsert({ where: { name: 'Alta (4h)' }, update: {}, create: { name: 'Alta (4h)', color: '#f59e0b' } });
  const taskPrio4 = await prisma.taskPrioritySla.upsert({ where: { name: 'Urgente (2h)' }, update: {}, create: { name: 'Urgente (2h)', color: '#ef4444' } });

  const noticePrio1 = await prisma.noticePriority.upsert({ where: { name: 'Baixa' }, update: {}, create: { name: 'Baixa', color: '#10b981' } });
  const noticePrio2 = await prisma.noticePriority.upsert({ where: { name: 'Média' }, update: {}, create: { name: 'Média', color: '#3b82f6' } });
  const noticePrio3 = await prisma.noticePriority.upsert({ where: { name: 'Alta' }, update: {}, create: { name: 'Alta', color: '#f59e0b' } });
  const noticePrio4 = await prisma.noticePriority.upsert({ where: { name: 'Urgente' }, update: {}, create: { name: 'Urgente', color: '#ef4444' } });

  console.log('Seed das tabelas auxiliares, Base de Conhecimento, Links, Ferramentas, Arquivos, RBAC e Prioridades concluído.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
