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
  const hashedPassword = await bcrypt.hash("password123", 10);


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

  // Artigos de exemplo removidos para produção.

  // --- SEED LINKS ÚTEIS ---
  const linkCatMon = await prisma.linkCategory.upsert({ where: { name: 'Monitoramento' }, update: {}, create: { name: 'Monitoramento' } });
  const linkCatInfra = await prisma.linkCategory.upsert({ where: { name: 'Infraestrutura' }, update: {}, create: { name: 'Infraestrutura' } });
  const linkCatAten = await prisma.linkCategory.upsert({ where: { name: 'Atendimento' }, update: {}, create: { name: 'Atendimento' } });
  const linkCatRedes = await prisma.linkCategory.upsert({ where: { name: 'Redes' }, update: {}, create: { name: 'Redes' } });
  const linkCatSis = await prisma.linkCategory.upsert({ where: { name: 'Sistemas' }, update: {}, create: { name: 'Sistemas' } });

  const linkCount = await prisma.quickLink.count();
  if (linkCount === 0) {
    await prisma.quickLink.createMany({
      data: [
        {
          title: 'Zabbix - Monitoramento de Ativos & Servidores',
          url: 'http://zabbix.interno.serrana',
          categoryId: linkCatMon.id,
          description: 'Painel de alarmes, consumo de CPU/Memória e status de links de internet.',
          isFavorite: true,
        },
        {
          title: 'Proxmox Virtual Environment (Cluster)',
          url: 'https://192.168.0.5:8006',
          categoryId: linkCatInfra.id,
          description: 'Gerenciador de máquinas virtuais e containers LXC do datacenter.',
          isFavorite: true,
        },
        {
          title: 'GLPI - Gestão de Chamados e Tickets',
          url: 'http://suporte.serrana.com.br',
          categoryId: linkCatAten.id,
          description: 'Central de chamados e solicitações dos colaboradores da empresa.',
          isFavorite: false,
        },
        {
          title: 'Portal do Roteador Borda (MikroTik / Fortinet)',
          url: 'https://192.168.0.1:8443',
          categoryId: linkCatRedes.id,
          description: 'Configuração de firewall, regras de NAT, rotas BGP e VPNs.',
          isFavorite: true,
        },
        {
          title: 'Documentação Oficial do Fornecedor ERP',
          url: 'https://wiki.erp-provider.com',
          categoryId: linkCatSis.id,
          description: 'Manuais técnicos de APIs, dicionário de dados e módulos fiscais.',
          isFavorite: false,
        },
      ],
    });
  }

  // --- SEED FERRAMENTAS INTERNAS ---
  const toolCatAcesso = await prisma.toolCategory.upsert({ where: { name: 'Acesso Remoto' }, update: {}, create: { name: 'Acesso Remoto' } });
  const toolCatRedes = await prisma.toolCategory.upsert({ where: { name: 'Redes' }, update: {}, create: { name: 'Redes' } });
  const toolCatUtils = await prisma.toolCategory.upsert({ where: { name: 'Utilitários' }, update: {}, create: { name: 'Utilitários' } });

  const toolCount = await prisma.internalTool.count();
  if (toolCount === 0) {
    await prisma.internalTool.createMany({
      data: [
        {
          name: 'AnyDesk Corporativo',
          description: 'Cliente de suporte remoto seguro para atendimento rápido a estações de trabalho.',
          categoryId: toolCatAcesso.id,
          version: '8.0.1',
          externalUrl: 'https://anydesk.com/pt/downloads/windows',
        },
        {
          name: 'PuTTY & KiTTY (SSH/Telnet)',
          description: 'Terminal leve e portátil para gerenciamento de switches, roteadores e servidores Linux.',
          categoryId: toolCatRedes.id,
          version: '0.81',
          externalUrl: 'https://www.putty.org/',
        },
        {
          name: 'Advanced IP Scanner',
          description: 'Scanner de rede local para varredura rápida de portas, hostnames e endereços MAC.',
          categoryId: toolCatRedes.id,
          version: '2.5.4',
          externalUrl: 'https://www.advanced-ip-scanner.com/br/',
        },
        {
          name: 'Wireshark Network Analyzer',
          description: 'Analisador de protocolos de rede e captura de pacotes para diagnóstico avançado.',
          categoryId: toolCatRedes.id,
          version: '4.2.4',
          externalUrl: 'https://www.wireshark.org/download.html',
        },
        {
          name: '7-Zip Portable',
          description: 'Compactador e descompactador de arquivos de alto desempenho.',
          categoryId: toolCatUtils.id,
          version: '24.05',
          externalUrl: 'https://www.7-zip.org/download.html',
        },
      ],
    });
  }

  // --- SEED REPOSITÓRIO DE ARQUIVOS (Removido) ---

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

  await prisma.appSetting.upsert({
    where: { key: 'COMPANY_NAME' },
    update: {},
    create: { key: 'COMPANY_NAME', value: 'SCTI - Serrana', description: 'Nome do Sistema / Empresa' }
  });

  await prisma.appSetting.upsert({
    where: { key: 'MIN_PASSWORD_LENGTH' },
    update: {},
    create: { key: 'MIN_PASSWORD_LENGTH', value: '6', description: 'Tamanho mínimo de Senha' }
  });

  await prisma.appSetting.upsert({
    where: { key: 'UPLOAD_LIMIT_MB' },
    update: {},
    create: { key: 'UPLOAD_LIMIT_MB', value: '5', description: 'Limite máximo por arquivo (MB)' }
  });

  console.log('Seed das tabelas auxiliares, Base de Conhecimento, Links, Ferramentas, Arquivos, RBAC, Configurações Base e Prioridades concluído.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
