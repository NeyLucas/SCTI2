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
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
