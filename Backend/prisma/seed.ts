import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import dotenv from 'dotenv';
import { seedAndBackfillAccessControl } from '../src/lib/dbInit';

dotenv.config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  // --- CONFIGURAÇÕES ESSENCIAIS DO SISTEMA & RBAC ---
  const defaultRbacMatrix = JSON.stringify({
    SUPERVISOR: { users: ["view"], settings: [], contracts: ["view", "create", "edit", "delete"] },
    ASSISTENTE: { users: ["view"], settings: [], contracts: [] },
    AUXILIAR: { users: [], settings: [], contracts: [] },
    ESTAGIARIO: { users: [], settings: [], contracts: [] },
    APRENDIZ: { users: [], settings: [], contracts: [] },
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

  await seedAndBackfillAccessControl(prisma);

  console.log('Seed limpo: configurações essenciais, setor TI e perfis de acesso aplicados.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
