import { format, subDays, addDays } from 'date-fns';

const today = new Date();

export const MOCK_USERS = [
  { id: '1', name: 'Administrador TI', email: 'admin@serrana.com.br', role: 'Admin', status: 'Ativo' },
  { id: '2', name: 'João Silva', email: 'joao.silva@serrana.com.br', role: 'Assistente', status: 'Ativo' },
  { id: '3', name: 'Maria Souza', email: 'maria.souza@serrana.com.br', role: 'Supervisor', status: 'Ativo' },
  { id: '4', name: 'Pedro Alves', email: 'pedro.alves@serrana.com.br', role: 'Estagiário', status: 'Inativo' },
];

export const MOCK_NOTICES = [
  { id: '1', title: 'Manutenção Servidor ERP', content: 'O servidor do ERP ficará indisponível no domingo das 02:00 às 04:00. Por favor, programem suas rotinas para não dependerem do sistema durante esta janela. Em caso de dúvidas, procurar a supervisão.', date: subDays(today, 1).toISOString(), author: 'Administrador TI', priority: 'high', active: true },
  { id: '2', title: 'Nova política de senhas', content: 'Lembrando a todos que as senhas devem conter mínimo de 12 caracteres, com letras maiúsculas, minúsculas, números e caracteres especiais. Atualizem as senhas dos roteadores conforme a nova norma de segurança da matriz.', date: subDays(today, 3).toISOString(), author: 'Maria Souza', priority: 'medium', active: true },
  { id: '3', title: 'Atualização de Antivírus', content: 'Todas as máquinas devem ser reiniciadas até sexta-feira para que as novas definições do EDR sejam aplicadas. Favor avisarem os setores.', date: today.toISOString(), author: 'João Silva', priority: 'low', active: true },
  { id: '4', title: 'Feriado Municipal', content: 'Aviso sobre o regime de plantão no próximo feriado municipal. Escala já está disponível na Base de Conhecimento.', date: subDays(today, 7).toISOString(), author: 'Maria Souza', priority: 'low', active: true },
  { id: '5', title: 'Manutenção Preventiva de Ar-Condicionado', content: 'Ocorrerá manutenção nos aparelhos de ar-condicionado da sala dos servidores nesta quinta. Haverá oscilação de temperatura, mas sem impacto no funcionamento dos equipamentos.', date: subDays(today, 2).toISOString(), author: 'Administrador TI', priority: 'medium', active: true },
  { id: '6', title: 'Novos Ramais VoIP', content: 'Os novos ramais do setor de atendimento já estão operacionais. Atualizem a lista telefônica nos seus respectivos murais. Tabela anexa.', date: subDays(today, 4).toISOString(), author: 'João Silva', priority: 'low', active: true },
  { id: '7', title: 'Instabilidade Links de Internet', content: 'Estamos cientes de lentidão nos links da filial Sul devido às fortes chuvas. Operadora já foi acionada (protocolo 1293812398) e prazo de normalização é de 4 horas.', date: today.toISOString(), author: 'Maria Souza', priority: 'high', active: true },
];

export const MOCK_TASKS = [
  { id: '1', title: 'Formatar máquina Contabilidade', description: 'Realizar backup e formatar a máquina do setor contábil.', status: 'todo', priority: 'high', assignee: 'João Silva', dueDate: addDays(today, 2).toISOString() },
  { id: '2', title: 'Revisar regras de Firewall', description: 'Analisar logs e bloquear IPs suspeitos reportados.', status: 'in_progress', priority: 'high', assignee: 'Administrador TI', dueDate: today.toISOString() },
  { id: '3', title: 'Criar usuário novo colaborador', description: 'Criar email e acessos para o novo colaborador do RH.', status: 'done', priority: 'medium', assignee: 'Maria Souza', dueDate: subDays(today, 1).toISOString() },
  { id: '4', title: 'Trocar toner impressora Diretoria', description: 'O toner preto está em 5%.', status: 'todo', priority: 'low', assignee: 'Pedro Alves', dueDate: addDays(today, 5).toISOString() },
];

export const MOCK_WIFIS = [
  { id: '1', branch: 'Matriz', sector: 'Visitantes', ssid: 'Serrana-Visitantes', password: 'bemvindoserrana', description: 'Rede isolada para clientes' },
  { id: '2', branch: 'Matriz', sector: 'Diretoria', ssid: 'Serrana-Dir', password: 'dir!@#2024', description: 'Acesso total' },
  { id: '3', branch: 'Filial Sul', sector: 'Geral', ssid: 'Serrana-Sul', password: 'sul#geral24', description: 'Rede principal da filial' },
];

export const MOCK_PASSWORDS = [
  { id: '1', title: 'Conta Admin Google Workspace', category: 'Sistemas Cloud', username: 'admin@serrana.com.br', password: 'SuperSecretPassword!2024', url: 'admin.google.com' },
  { id: '2', title: 'Banco de Dados ERP - Produção', category: 'Infraestrutura', username: 'postgres_admin', password: 'db_prod_#Serrana99', url: '192.168.0.10:5432' },
  { id: '3', title: 'Painel Cloudflare', category: 'Rede', username: 'ti@serrana.com.br', password: 'cf_domain_admin!@', url: 'cloudflare.com' },
];

export const MOCK_IPS = [
  { id: '1', ip: '192.168.0.10', type: 'Servidor', hostname: 'SRV-ERP-01', description: 'Servidor principal do ERP', status: 'active', branch: 'Matriz' },
  { id: '2', ip: '192.168.0.11', type: 'Servidor', hostname: 'SRV-AD-01', description: 'Active Directory Primário', status: 'active', branch: 'Matriz' },
  { id: '3', ip: '192.168.1.50', type: 'Impressora', hostname: 'PRN-DIR-01', description: 'Impressora Diretoria', status: 'active', branch: 'Matriz' },
  { id: '4', ip: '10.0.0.1', type: 'Roteador', hostname: 'RT-EDGE-SUL', description: 'Roteador Borda', status: 'active', branch: 'Filial Sul' },
];

export const MOCK_NETWORK_RESOURCES = [
  { id: '1', name: 'Pasta Compartilhada - RH', path: '\\\\SRV-FS-01\\RH', protocol: 'SMB', permission: 'Restrito', description: 'Arquivos do setor de RH' },
  { id: '2', name: 'Pasta Pública - Marketing', path: '\\\\SRV-FS-01\\Marketing', protocol: 'SMB', permission: 'Leitura para todos', description: 'Materiais de marketing' },
  { id: '3', name: 'FTP Backup', path: 'ftp://192.168.0.20', protocol: 'FTP', permission: 'Apenas TI', description: 'Servidor de backups rotativos' },
];

export const MOCK_LINKS = [
  { id: '1', title: 'Zabbix - Monitoramento', url: 'http://zabbix.interno.serrana', category: 'Monitoramento', isFavorite: true },
  { id: '2', title: 'Proxmox VE', url: 'https://192.168.0.5:8006', category: 'Infraestrutura', isFavorite: true },
  { id: '3', title: 'Painel Chamados (GLPI)', url: 'http://suporte.serrana.com.br', category: 'Atendimento', isFavorite: false },
  { id: '4', title: 'Documentação ERP', url: 'https://wiki.erp-provider.com', category: 'Sistemas', isFavorite: false },
];

export const MOCK_FILES = [
  { id: '1', name: 'Manual_Telefonia_IP_v2.pdf', type: 'pdf', size: '2.4 MB', category: 'Manuais', date: subDays(today, 10).toISOString() },
  { id: '2', name: 'script_backup_db.ps1', type: 'script', size: '12 KB', category: 'Scripts', date: subDays(today, 2).toISOString() },
  { id: '3', name: 'Topologia_Rede_Matriz.vsdx', type: 'diagram', size: '5.1 MB', category: 'Documentação', date: subDays(today, 45).toISOString() },
  { id: '4', name: 'Logo_Serrana_Vetor.svg', type: 'image', size: '1.2 MB', category: 'Assets', date: subDays(today, 120).toISOString() },
];

export const MOCK_TOOLS = [
  { id: '1', name: 'AnyDesk', description: 'Instalador do software de acesso remoto AnyDesk (Windows)', category: 'Acesso Remoto' },
  { id: '2', name: 'Putty', description: 'Cliente SSH e Telnet leve e portátil', category: 'Redes' },
  { id: '3', name: 'Advanced IP Scanner', description: 'Scanner de rede gratuito e confiável', category: 'Redes' },
  { id: '4', name: 'WinRAR', description: 'Compactador de arquivos essencial', category: 'Utilitários' },
];

export const MOCK_ARTICLES = [
  { id: '1', title: 'Procedimento para Integração de Novo Funcionário (Onboarding)', category: 'Processos RH', author: 'Maria Souza', date: subDays(today, 20).toISOString(), tags: ['RH', 'Onboarding', 'AD'] },
  { id: '2', title: 'Resolução: Erro 403 no portal do ERP', category: 'Troubleshooting ERP', author: 'João Silva', date: subDays(today, 5).toISOString(), tags: ['ERP', 'Erro 403'] },
  { id: '3', title: 'Configuração de VPN via FortiClient', category: 'Redes e Acesso', author: 'Administrador TI', date: subDays(today, 60).toISOString(), tags: ['VPN', 'Fortinet', 'Acesso Remoto'] },
  { id: '4', title: 'Escala de Plantão 2024', category: 'Administrativo', author: 'Maria Souza', date: subDays(today, 100).toISOString(), tags: ['Plantão', 'Horários'] },
];

export const MOCK_MESSAGES = [
  { id: '1', sender: 'Maria Souza', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Maria', message: 'Pessoal, o servidor de email está com um pequeno delay, já abri chamado com o provedor.', time: '10:30', isUnread: true },
  { id: '2', sender: 'João Silva', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Joao', message: 'Finalizei a formatação do PC da contabilidade, vou entregar lá agora.', time: '09:15', isUnread: false },
  { id: '3', sender: 'Pedro Alves', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Pedro', message: 'Alguém tem o cabo console do switch Cisco da matriz? Não estou achando na gaveta.', time: 'Ontem', isUnread: false },
];

export const MOCK_INVENTORY = [
  { id: '1', name: 'Notebook Dell Latitude 3420', description: 'Intel Core i5, 8GB RAM, 256GB SSD', quantityAvailable: 12, quantityDefective: 3, category: 'Equipamentos' },
  { id: '2', name: 'Monitor LG 24"', description: 'Monitor Full HD com HDMI', quantityAvailable: 8, quantityDefective: 0, category: 'Periféricos' },
  { id: '3', name: 'Mouse Sem Fio Logitech', description: 'Mouse wireless M185', quantityAvailable: 15, quantityDefective: 5, category: 'Periféricos' },
  { id: '4', name: 'Switch Cisco 24 portas', description: 'Switch gerenciável Gigabit', quantityAvailable: 2, quantityDefective: 1, category: 'Rede' },
];

export const MOCK_REMINDERS = [
  { id: '1', title: 'Renovar licença do Office', date: today.toISOString(), done: false },
  { id: '2', title: 'Reunião de alinhamento com RH', date: subDays(today, 2).toISOString(), done: true },
  { id: '3', title: 'Fazer backup do servidor de arquivos', date: addDays(today, 1).toISOString(), done: false },
];

export const MOCK_DIRECT_MESSAGES = {
  '2': [ // João Silva
    { id: '1', senderId: '1', text: 'E aí João, conseguiu finalizar a formatação?', time: '09:00' },
    { id: '2', senderId: '2', text: 'Bom dia! Finalizei sim, vou entregar agora.', time: '09:15' },
  ],
  '3': [ // Maria Souza
    { id: '1', senderId: '3', text: 'O novo roteador chegou, pode vir buscar na sala da diretoria.', time: 'Ontem' },
  ]
};
