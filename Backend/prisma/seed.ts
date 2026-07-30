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
    update: {},
    create: {
      name: 'Administrador SCTI',
      email: 'admin@serrana.com.br',
      password: hashedPassword,
      role: 'ADMIN',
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

  console.log('Seed das tabelas auxiliares concluído.', { branch1, branch2, ipType1, invCat1 });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
