import { PrismaClient } from '@prisma/client';

const IDEMPOTENT_SCHEMA_SYNC_SQL = `
DO $scti_sync$
BEGIN
    -- 1. Enums
    BEGIN
        CREATE TYPE "TransactionType" AS ENUM ('IN', 'OUT');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;

    BEGIN
        CREATE TYPE "AllocationStatus" AS ENUM ('IN_USE', 'PARTIALLY_RETURNED', 'RETURNED');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;

    BEGIN
        CREATE TYPE "ComputerType" AS ENUM ('NOTEBOOK', 'PC');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;

    BEGIN
        CREATE TYPE "TermStatus" AS ENUM ('ACTIVE', 'RETURNED', 'CANCELED');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;

    BEGIN
        CREATE TYPE "BillingCycle" AS ENUM ('MONTHLY', 'YEARLY');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;

    BEGIN
        CREATE TYPE "ContractStatus" AS ENUM ('ACTIVE', 'EXPIRING', 'EXPIRED', 'CANCELED');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;

    -- 2. Colunas adicionadas em tabelas pré-existentes
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Notebook') THEN
        ALTER TABLE "Notebook" ADD COLUMN IF NOT EXISTS "type" "ComputerType" NOT NULL DEFAULT 'NOTEBOOK';
    END IF;

    -- 3. Tabela InventoryTransaction
    CREATE TABLE IF NOT EXISTS "InventoryTransaction" (
        "id" TEXT NOT NULL,
        "type" "TransactionType" NOT NULL,
        "quantity" INTEGER NOT NULL,
        "reason" TEXT,
        "batchId" TEXT,
        "isDefective" BOOLEAN NOT NULL DEFAULT false,
        "isTransfer" BOOLEAN NOT NULL DEFAULT false,
        "itemId" TEXT NOT NULL,
        "userId" TEXT NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "InventoryTransaction_pkey" PRIMARY KEY ("id")
    );

    ALTER TABLE "InventoryTransaction" ADD COLUMN IF NOT EXISTS "batchId" TEXT;
    ALTER TABLE "InventoryTransaction" ADD COLUMN IF NOT EXISTS "isDefective" BOOLEAN NOT NULL DEFAULT false;
    ALTER TABLE "InventoryTransaction" ADD COLUMN IF NOT EXISTS "isTransfer" BOOLEAN NOT NULL DEFAULT false;

    -- 4. Tabela InventoryAllocation
    CREATE TABLE IF NOT EXISTS "InventoryAllocation" (
        "id" TEXT NOT NULL,
        "itemId" TEXT NOT NULL,
        "quantity" INTEGER NOT NULL,
        "returnedQuantity" INTEGER NOT NULL DEFAULT 0,
        "recipient" TEXT NOT NULL,
        "branchId" TEXT,
        "checkoutDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "returnDate" TIMESTAMP(3),
        "status" "AllocationStatus" NOT NULL DEFAULT 'IN_USE',
        "notes" TEXT,
        "isDefective" BOOLEAN NOT NULL DEFAULT false,
        "userId" TEXT NOT NULL,
        "returnedByUserId" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "InventoryAllocation_pkey" PRIMARY KEY ("id")
    );

    -- 5. Tabela ResponsibilityTerm
    CREATE TABLE IF NOT EXISTS "ResponsibilityTerm" (
        "id" TEXT NOT NULL,
        "termNumber" SERIAL NOT NULL,
        "authCode" TEXT NOT NULL,
        "category" TEXT NOT NULL,
        "recipientName" TEXT NOT NULL,
        "recipientCpf" TEXT NOT NULL,
        "recipientRole" TEXT,
        "recipientSector" TEXT,
        "recipientEmail" TEXT,
        "recipientPhone" TEXT,
        "deviceName" TEXT NOT NULL,
        "serialOrImei" TEXT NOT NULL,
        "deviceValue" DOUBLE PRECISION,
        "chipNumber" TEXT,
        "deviceEmail" TEXT,
        "accessories" TEXT[] DEFAULT ARRAY[]::TEXT[],
        "deliveryCondition" TEXT,
        "deliveryDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "expectedReturnDate" TIMESTAMP(3),
        "returnDate" TIMESTAMP(3),
        "returnCondition" TEXT,
        "status" "TermStatus" NOT NULL DEFAULT 'ACTIVE',
        "notes" TEXT,
        "branchId" TEXT NOT NULL,
        "technicianId" TEXT NOT NULL,
        "allocationId" TEXT,
        "mobileDeviceId" TEXT,
        "notebookId" TEXT,
        "dataCollectorId" TEXT,
        "signedFileUrl" TEXT,
        "signedFileName" TEXT,
        "signedFileSize" INTEGER,
        "signedMimeType" TEXT,
        "signedUploadedAt" TIMESTAMP(3),
        "signedNotes" TEXT,
        "signedUploadedById" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "ResponsibilityTerm_pkey" PRIMARY KEY ("id")
    );

    ALTER TABLE "ResponsibilityTerm" ADD COLUMN IF NOT EXISTS "deviceEmail" TEXT;
    ALTER TABLE "ResponsibilityTerm" ADD COLUMN IF NOT EXISTS "signedFileUrl" TEXT;
    ALTER TABLE "ResponsibilityTerm" ADD COLUMN IF NOT EXISTS "signedFileName" TEXT;
    ALTER TABLE "ResponsibilityTerm" ADD COLUMN IF NOT EXISTS "signedFileSize" INTEGER;
    ALTER TABLE "ResponsibilityTerm" ADD COLUMN IF NOT EXISTS "signedMimeType" TEXT;
    ALTER TABLE "ResponsibilityTerm" ADD COLUMN IF NOT EXISTS "signedUploadedAt" TIMESTAMP(3);
    ALTER TABLE "ResponsibilityTerm" ADD COLUMN IF NOT EXISTS "signedNotes" TEXT;
    ALTER TABLE "ResponsibilityTerm" ADD COLUMN IF NOT EXISTS "signedUploadedById" TEXT;

    -- 6. Tabela Contract
    CREATE TABLE IF NOT EXISTS "Contract" (
        "id" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "provider" TEXT NOT NULL,
        "contractNumber" TEXT,
        "category" TEXT,
        "billingCycle" "BillingCycle" NOT NULL DEFAULT 'MONTHLY',
        "amount" DOUBLE PRECISION NOT NULL,
        "monthlyAmount" DOUBLE PRECISION NOT NULL,
        "yearlyAmount" DOUBLE PRECISION NOT NULL,
        "startDate" TIMESTAMP(3) NOT NULL,
        "endDate" TIMESTAMP(3),
        "status" "ContractStatus" NOT NULL DEFAULT 'ACTIVE',
        "notes" TEXT,
        "fileUrl" TEXT,
        "fileName" TEXT,
        "fileSize" INTEGER,
        "fileType" TEXT,
        "createdById" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "Contract_pkey" PRIMARY KEY ("id")
    );

    -- 7. Tabela AuditLog
    CREATE TABLE IF NOT EXISTS "AuditLog" (
        "id" TEXT NOT NULL,
        "action" TEXT NOT NULL,
        "entity" TEXT NOT NULL,
        "entityId" TEXT,
        "details" TEXT,
        "contractId" TEXT,
        "userId" TEXT,
        "ipAddress" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
    );

    -- 8. Tabela ContractCategory
    CREATE TABLE IF NOT EXISTS "ContractCategory" (
        "id" TEXT NOT NULL,
        "name" TEXT NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "ContractCategory_pkey" PRIMARY KEY ("id")
    );
    CREATE UNIQUE INDEX IF NOT EXISTS "ContractCategory_name_key" ON "ContractCategory"("name");

    -- 9. Índices
    CREATE INDEX IF NOT EXISTS "InventoryAllocation_itemId_idx" ON "InventoryAllocation"("itemId");
    CREATE INDEX IF NOT EXISTS "InventoryAllocation_status_idx" ON "InventoryAllocation"("status");
    CREATE INDEX IF NOT EXISTS "InventoryAllocation_recipient_idx" ON "InventoryAllocation"("recipient");

    CREATE UNIQUE INDEX IF NOT EXISTS "ResponsibilityTerm_authCode_key" ON "ResponsibilityTerm"("authCode");
    CREATE UNIQUE INDEX IF NOT EXISTS "ResponsibilityTerm_allocationId_key" ON "ResponsibilityTerm"("allocationId");
    CREATE INDEX IF NOT EXISTS "ResponsibilityTerm_recipientCpf_idx" ON "ResponsibilityTerm"("recipientCpf");
    CREATE INDEX IF NOT EXISTS "ResponsibilityTerm_serialOrImei_idx" ON "ResponsibilityTerm"("serialOrImei");
    CREATE INDEX IF NOT EXISTS "ResponsibilityTerm_status_idx" ON "ResponsibilityTerm"("status");
    CREATE INDEX IF NOT EXISTS "ResponsibilityTerm_branchId_idx" ON "ResponsibilityTerm"("branchId");
    CREATE INDEX IF NOT EXISTS "ResponsibilityTerm_authCode_idx" ON "ResponsibilityTerm"("authCode");
    CREATE INDEX IF NOT EXISTS "ResponsibilityTerm_signedUploadedAt_idx" ON "ResponsibilityTerm"("signedUploadedAt");

    CREATE INDEX IF NOT EXISTS "Contract_status_idx" ON "Contract"("status");
    CREATE INDEX IF NOT EXISTS "Contract_startDate_idx" ON "Contract"("startDate");
    CREATE INDEX IF NOT EXISTS "Contract_endDate_idx" ON "Contract"("endDate");
    CREATE INDEX IF NOT EXISTS "Contract_provider_idx" ON "Contract"("provider");

    CREATE INDEX IF NOT EXISTS "AuditLog_entity_idx" ON "AuditLog"("entity");
    CREATE INDEX IF NOT EXISTS "AuditLog_entityId_idx" ON "AuditLog"("entityId");
    CREATE INDEX IF NOT EXISTS "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

    -- 10. Foreign Keys (Idempotentes)
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'InventoryItem')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'InventoryTransaction_itemId_fkey') THEN
        ALTER TABLE "InventoryTransaction" ADD CONSTRAINT "InventoryTransaction_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "InventoryItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'User')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'InventoryTransaction_userId_fkey') THEN
        ALTER TABLE "InventoryTransaction" ADD CONSTRAINT "InventoryTransaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'User')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'InventoryAllocation_userId_fkey') THEN
        ALTER TABLE "InventoryAllocation" ADD CONSTRAINT "InventoryAllocation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'User')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'InventoryAllocation_returnedByUserId_fkey') THEN
        ALTER TABLE "InventoryAllocation" ADD CONSTRAINT "InventoryAllocation_returnedByUserId_fkey" FOREIGN KEY ("returnedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'InventoryItem')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'InventoryAllocation_itemId_fkey') THEN
        ALTER TABLE "InventoryAllocation" ADD CONSTRAINT "InventoryAllocation_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "InventoryItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Branch')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'InventoryAllocation_branchId_fkey') THEN
        ALTER TABLE "InventoryAllocation" ADD CONSTRAINT "InventoryAllocation_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Branch')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ResponsibilityTerm_branchId_fkey') THEN
        ALTER TABLE "ResponsibilityTerm" ADD CONSTRAINT "ResponsibilityTerm_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'User')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ResponsibilityTerm_technicianId_fkey') THEN
        ALTER TABLE "ResponsibilityTerm" ADD CONSTRAINT "ResponsibilityTerm_technicianId_fkey" FOREIGN KEY ("technicianId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ResponsibilityTerm_allocationId_fkey') THEN
        ALTER TABLE "ResponsibilityTerm" ADD CONSTRAINT "ResponsibilityTerm_allocationId_fkey" FOREIGN KEY ("allocationId") REFERENCES "InventoryAllocation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'MobileDevice')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ResponsibilityTerm_mobileDeviceId_fkey') THEN
        ALTER TABLE "ResponsibilityTerm" ADD CONSTRAINT "ResponsibilityTerm_mobileDeviceId_fkey" FOREIGN KEY ("mobileDeviceId") REFERENCES "MobileDevice"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Notebook')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ResponsibilityTerm_notebookId_fkey') THEN
        ALTER TABLE "ResponsibilityTerm" ADD CONSTRAINT "ResponsibilityTerm_notebookId_fkey" FOREIGN KEY ("notebookId") REFERENCES "Notebook"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'DataCollector')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ResponsibilityTerm_dataCollectorId_fkey') THEN
        ALTER TABLE "ResponsibilityTerm" ADD CONSTRAINT "ResponsibilityTerm_dataCollectorId_fkey" FOREIGN KEY ("dataCollectorId") REFERENCES "DataCollector"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'User')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ResponsibilityTerm_signedUploadedById_fkey') THEN
        ALTER TABLE "ResponsibilityTerm" ADD CONSTRAINT "ResponsibilityTerm_signedUploadedById_fkey" FOREIGN KEY ("signedUploadedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'User')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Contract_createdById_fkey') THEN
        ALTER TABLE "Contract" ADD CONSTRAINT "Contract_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AuditLog_contractId_fkey') THEN
        ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "Contract"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'User')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AuditLog_userId_fkey') THEN
        ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END
$scti_sync$;
`;

export async function ensureDatabaseSchema(prisma: PrismaClient): Promise<void> {
  try {
    await prisma.$executeRawUnsafe(IDEMPOTENT_SCHEMA_SYNC_SQL);
    console.log('✅ Schema do banco de dados verificado e sincronizado com sucesso.');
  } catch (error) {
    console.error('⚠️ Aviso ao verificar schema automático no startup:', error);
  }
}
