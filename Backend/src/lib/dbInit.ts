import { PrismaClient, Role, VaultRole } from '@prisma/client';
import { sanitizePermissions } from './rbacCatalog';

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

    BEGIN
        CREATE TYPE "VaultRole" AS ENUM ('MANAGER', 'EDITOR', 'VIEWER');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;

    BEGIN
        CREATE TYPE "PrintingRecordType" AS ENUM ('CONSUMPTION', 'COMANDA');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;

    -- 2. Colunas adicionadas em tabelas pré-existentes
    -- (Tabela Notebook foi descontinuada)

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
        "allocationType" TEXT NOT NULL DEFAULT 'OUTROS',
        "rca" TEXT,
        "phoneNumber" TEXT,
        "deviceEmail" TEXT,
        "devicePassword" TEXT,
        "remoteUser" TEXT,
        "userId" TEXT NOT NULL,
        "returnedByUserId" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "InventoryAllocation_pkey" PRIMARY KEY ("id")
    );

    ALTER TABLE "InventoryAllocation" ADD COLUMN IF NOT EXISTS "allocationType" TEXT NOT NULL DEFAULT 'OUTROS';
    ALTER TABLE "InventoryAllocation" ADD COLUMN IF NOT EXISTS "rca" TEXT;
    ALTER TABLE "InventoryAllocation" ADD COLUMN IF NOT EXISTS "phoneNumber" TEXT;
    ALTER TABLE "InventoryAllocation" ADD COLUMN IF NOT EXISTS "deviceEmail" TEXT;
    ALTER TABLE "InventoryAllocation" ADD COLUMN IF NOT EXISTS "devicePassword" TEXT;
    ALTER TABLE "InventoryAllocation" ADD COLUMN IF NOT EXISTS "remoteUser" TEXT;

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
        "quantity" INTEGER NOT NULL DEFAULT 1,
        "branchId" TEXT NOT NULL,
        "technicianId" TEXT NOT NULL,
        "allocationId" TEXT,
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

    ALTER TABLE "ResponsibilityTerm" ADD COLUMN IF NOT EXISTS "quantity" INTEGER NOT NULL DEFAULT 1;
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

    -- 9. Módulo de Impressões (Printer, PrintingMonthlyBatch, PrintingEntry)
    CREATE TABLE IF NOT EXISTS "Printer" (
        "id" TEXT NOT NULL,
        "name" TEXT NOT NULL,
        "serialNumber" TEXT NOT NULL,
        "sector" TEXT NOT NULL,
        "active" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "Printer_pkey" PRIMARY KEY ("id")
    );

    CREATE TABLE IF NOT EXISTS "PrintingMonthlyBatch" (
        "id" TEXT NOT NULL,
        "referenceMonth" TEXT NOT NULL,
        "pageUnitPrice" DOUBLE PRECISION NOT NULL,
        "notes" TEXT,
        "totalPages" INTEGER NOT NULL DEFAULT 0,
        "consumptionTotal" DOUBLE PRECISION NOT NULL DEFAULT 0,
        "comandaTotal" DOUBLE PRECISION NOT NULL DEFAULT 0,
        "grandTotal" DOUBLE PRECISION NOT NULL DEFAULT 0,
        "createdById" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "PrintingMonthlyBatch_pkey" PRIMARY KEY ("id")
    );

    CREATE TABLE IF NOT EXISTS "PrintingEntry" (
        "id" TEXT NOT NULL,
        "batchId" TEXT NOT NULL,
        "type" "PrintingRecordType" NOT NULL,
        "printerId" TEXT,
        "label" TEXT NOT NULL,
        "sector" TEXT NOT NULL,
        "serialNumber" TEXT,
        "consumptionType" TEXT,
        "previousReading" INTEGER,
        "currentReading" INTEGER,
        "consumption" INTEGER,
        "unitPrice" DOUBLE PRECISION,
        "amount" DOUBLE PRECISION NOT NULL,
        "sortOrder" INTEGER NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "PrintingEntry_pkey" PRIMARY KEY ("id")
    );

    CREATE UNIQUE INDEX IF NOT EXISTS "Printer_serialNumber_key" ON "Printer"("serialNumber");
    CREATE INDEX IF NOT EXISTS "Printer_active_idx" ON "Printer"("active");
    CREATE INDEX IF NOT EXISTS "Printer_sector_idx" ON "Printer"("sector");

    CREATE UNIQUE INDEX IF NOT EXISTS "PrintingMonthlyBatch_referenceMonth_key" ON "PrintingMonthlyBatch"("referenceMonth");
    CREATE INDEX IF NOT EXISTS "PrintingMonthlyBatch_referenceMonth_idx" ON "PrintingMonthlyBatch"("referenceMonth");
    CREATE INDEX IF NOT EXISTS "PrintingMonthlyBatch_createdAt_idx" ON "PrintingMonthlyBatch"("createdAt");

    CREATE INDEX IF NOT EXISTS "PrintingEntry_batchId_idx" ON "PrintingEntry"("batchId");
    CREATE INDEX IF NOT EXISTS "PrintingEntry_printerId_idx" ON "PrintingEntry"("printerId");
    CREATE INDEX IF NOT EXISTS "PrintingEntry_type_idx" ON "PrintingEntry"("type");
    CREATE UNIQUE INDEX IF NOT EXISTS "ContractCategory_name_key" ON "ContractCategory"("name");

    -- 8.1 Tabelas Department e AccessProfile e colunas em User
    CREATE TABLE IF NOT EXISTS "Department" (
        "id" TEXT NOT NULL,
        "name" TEXT NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "Department_pkey" PRIMARY KEY ("id")
    );
    CREATE UNIQUE INDEX IF NOT EXISTS "Department_name_key" ON "Department"("name");

    CREATE TABLE IF NOT EXISTS "AccessProfile" (
        "id" TEXT NOT NULL,
        "name" TEXT NOT NULL,
        "description" TEXT,
        "legacyRole" "Role",
        "isSystemAdmin" BOOLEAN NOT NULL DEFAULT false,
        "isSystemDefault" BOOLEAN NOT NULL DEFAULT false,
        "permissions" JSONB NOT NULL DEFAULT '{}',
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "AccessProfile_pkey" PRIMARY KEY ("id")
    );
    CREATE UNIQUE INDEX IF NOT EXISTS "AccessProfile_name_key" ON "AccessProfile"("name");
    CREATE UNIQUE INDEX IF NOT EXISTS "AccessProfile_legacyRole_key" ON "AccessProfile"("legacyRole");

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'User') THEN
        ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "profileId" TEXT;
        ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "departmentId" TEXT;
        CREATE INDEX IF NOT EXISTS "User_profileId_idx" ON "User"("profileId");
        CREATE INDEX IF NOT EXISTS "User_departmentId_idx" ON "User"("departmentId");
    END IF;

    -- 8.2 Tabelas de Multi-Cofres de Senhas
    CREATE TABLE IF NOT EXISTS "PasswordVault" (
        "id" TEXT NOT NULL,
        "name" TEXT NOT NULL,
        "description" TEXT,
        "isShared" BOOLEAN NOT NULL DEFAULT false,
        "allDepartments" BOOLEAN NOT NULL DEFAULT false,
        "departmentId" TEXT,
        "createdById" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "PasswordVault_pkey" PRIMARY KEY ("id")
    );
    CREATE INDEX IF NOT EXISTS "PasswordVault_departmentId_idx" ON "PasswordVault"("departmentId");
    CREATE INDEX IF NOT EXISTS "PasswordVault_isShared_idx" ON "PasswordVault"("isShared");

    CREATE TABLE IF NOT EXISTS "PasswordVaultDepartment" (
        "id" TEXT NOT NULL,
        "vaultId" TEXT NOT NULL,
        "departmentId" TEXT NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "PasswordVaultDepartment_pkey" PRIMARY KEY ("id")
    );
    CREATE UNIQUE INDEX IF NOT EXISTS "PasswordVaultDepartment_vaultId_departmentId_key" ON "PasswordVaultDepartment"("vaultId", "departmentId");
    CREATE INDEX IF NOT EXISTS "PasswordVaultDepartment_departmentId_idx" ON "PasswordVaultDepartment"("departmentId");

    CREATE TABLE IF NOT EXISTS "PasswordVaultMember" (
        "id" TEXT NOT NULL,
        "vaultId" TEXT NOT NULL,
        "userId" TEXT NOT NULL,
        "role" "VaultRole" NOT NULL DEFAULT 'VIEWER',
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "PasswordVaultMember_pkey" PRIMARY KEY ("id")
    );
    CREATE UNIQUE INDEX IF NOT EXISTS "PasswordVaultMember_vaultId_userId_key" ON "PasswordVaultMember"("vaultId", "userId");
    CREATE INDEX IF NOT EXISTS "PasswordVaultMember_userId_idx" ON "PasswordVaultMember"("userId");
    CREATE INDEX IF NOT EXISTS "PasswordVaultMember_vaultId_idx" ON "PasswordVaultMember"("vaultId");

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'PasswordCategory') THEN
        ALTER TABLE "PasswordCategory" ADD COLUMN IF NOT EXISTS "vaultId" TEXT;
        DROP INDEX IF EXISTS "PasswordCategory_name_key";
        CREATE UNIQUE INDEX IF NOT EXISTS "PasswordCategory_name_vaultId_key" ON "PasswordCategory"("name", "vaultId");
        CREATE INDEX IF NOT EXISTS "PasswordCategory_vaultId_idx" ON "PasswordCategory"("vaultId");
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Password') THEN
        ALTER TABLE "Password" ADD COLUMN IF NOT EXISTS "vaultId" TEXT;
        CREATE INDEX IF NOT EXISTS "Password_vaultId_idx" ON "Password"("vaultId");
        CREATE INDEX IF NOT EXISTS "Password_categoryId_idx" ON "Password"("categoryId");
    END IF;

    -- 9. Índices
    CREATE INDEX IF NOT EXISTS "InventoryAllocation_itemId_idx" ON "InventoryAllocation"("itemId");
    CREATE INDEX IF NOT EXISTS "InventoryAllocation_status_idx" ON "InventoryAllocation"("status");
    CREATE INDEX IF NOT EXISTS "InventoryAllocation_recipient_idx" ON "InventoryAllocation"("recipient");
    CREATE INDEX IF NOT EXISTS "InventoryAllocation_allocationType_idx" ON "InventoryAllocation"("allocationType");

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

    -- FKs legadas de MobileDevice, Notebook e DataCollector descontinuadas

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

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'User')
       AND EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'AccessProfile')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'User_profileId_fkey') THEN
        ALTER TABLE "User" ADD CONSTRAINT "User_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "AccessProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'User')
       AND EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Department')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'User_departmentId_fkey') THEN
        ALTER TABLE "User" ADD CONSTRAINT "User_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Department')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PasswordVault_departmentId_fkey') THEN
        ALTER TABLE "PasswordVault" ADD CONSTRAINT "PasswordVault_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'User')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PasswordVault_createdById_fkey') THEN
        ALTER TABLE "PasswordVault" ADD CONSTRAINT "PasswordVault_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PasswordVaultDepartment_vaultId_fkey') THEN
        ALTER TABLE "PasswordVaultDepartment" ADD CONSTRAINT "PasswordVaultDepartment_vaultId_fkey" FOREIGN KEY ("vaultId") REFERENCES "PasswordVault"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Department')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PasswordVaultDepartment_departmentId_fkey') THEN
        ALTER TABLE "PasswordVaultDepartment" ADD CONSTRAINT "PasswordVaultDepartment_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PasswordVaultMember_vaultId_fkey') THEN
        ALTER TABLE "PasswordVaultMember" ADD CONSTRAINT "PasswordVaultMember_vaultId_fkey" FOREIGN KEY ("vaultId") REFERENCES "PasswordVault"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'User')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PasswordVaultMember_userId_fkey') THEN
        ALTER TABLE "PasswordVaultMember" ADD CONSTRAINT "PasswordVaultMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'PasswordCategory')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PasswordCategory_vaultId_fkey') THEN
        ALTER TABLE "PasswordCategory" ADD CONSTRAINT "PasswordCategory_vaultId_fkey" FOREIGN KEY ("vaultId") REFERENCES "PasswordVault"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Password')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Password_vaultId_fkey') THEN
        ALTER TABLE "Password" ADD CONSTRAINT "Password_vaultId_fkey" FOREIGN KEY ("vaultId") REFERENCES "PasswordVault"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'User')
       AND EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'PrintingMonthlyBatch')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PrintingMonthlyBatch_createdById_fkey') THEN
        ALTER TABLE "PrintingMonthlyBatch" ADD CONSTRAINT "PrintingMonthlyBatch_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'PrintingEntry')
       AND EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'PrintingMonthlyBatch')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PrintingEntry_batchId_fkey') THEN
        ALTER TABLE "PrintingEntry" ADD CONSTRAINT "PrintingEntry_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "PrintingMonthlyBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'PrintingEntry')
       AND EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Printer')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PrintingEntry_printerId_fkey') THEN
        ALTER TABLE "PrintingEntry" ADD CONSTRAINT "PrintingEntry_printerId_fkey" FOREIGN KEY ("printerId") REFERENCES "Printer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END
$scti_sync$;
`;

interface DefaultProfileSeed {
  name: string;
  description: string;
  legacyRole: Role;
  isSystemAdmin: boolean;
  isSystemDefault: boolean;
}

const DEFAULT_PROFILES: DefaultProfileSeed[] = [
  {
    name: 'Administrador',
    description: 'Acesso administrativo completo ao sistema',
    legacyRole: 'ADMIN',
    isSystemAdmin: true,
    isSystemDefault: true,
  },
  {
    name: 'Supervisor',
    description: 'Supervisão operacional e gestão de equipe',
    legacyRole: 'SUPERVISOR',
    isSystemAdmin: false,
    isSystemDefault: true,
  },
  {
    name: 'Assistente',
    description: 'Atendimento e suporte operacional',
    legacyRole: 'ASSISTENTE',
    isSystemAdmin: false,
    isSystemDefault: true,
  },
  {
    name: 'Auxiliar',
    description: 'Apoio técnico e rotinas diárias',
    legacyRole: 'AUXILIAR',
    isSystemAdmin: false,
    isSystemDefault: true,
  },
  {
    name: 'Estagiário',
    description: 'Acompanhamento e suporte básico',
    legacyRole: 'ESTAGIARIO',
    isSystemAdmin: false,
    isSystemDefault: true,
  },
  {
    name: 'Aprendiz',
    description: 'Perfil inicial com acesso básico',
    legacyRole: 'APRENDIZ',
    isSystemAdmin: false,
    isSystemDefault: true,
  },
];

function buildBaselinePermissions(
  legacyRole: Role,
  legacyRoleMatrix: Record<string, unknown> | undefined
): Record<string, string[]> {
  const base: Record<string, unknown> =
    legacyRoleMatrix && typeof legacyRoleMatrix === 'object' && !Array.isArray(legacyRoleMatrix)
      ? { ...legacyRoleMatrix }
      : {};

  base.dashboard = ['view'];
  base.messages = ['view'];
  base.reminders = ['view'];
  base.notices =
    legacyRole === 'SUPERVISOR' ? ['view', 'create', 'edit', 'delete'] : ['view'];
  base.printing =
    legacyRole === 'SUPERVISOR' ? ['view', 'create', 'edit', 'delete'] : ['view'];

  const legacyTasks = Array.isArray(base.tasks) ? base.tasks : [];
  base.tasks = Array.from(new Set(['view', ...legacyTasks]));

  const legacyKnowledge = Array.isArray(base.knowledge) ? base.knowledge : [];
  const legacyKnowledgeBase = Array.isArray(base.knowledge_base) ? base.knowledge_base : [];
  if (legacyKnowledge.length > 0 || legacyKnowledgeBase.length > 0) {
    base.knowledge = Array.from(new Set([...legacyKnowledge, ...legacyKnowledgeBase]));
  }

  const invActions = Array.isArray(base.inventory) ? base.inventory : [];
  const derivedTerms = new Set<string>();
  if (invActions.includes('view')) {
    derivedTerms.add('view');
    if (invActions.includes('create')) {
      derivedTerms.add('attach_signed');
    }
    if (invActions.includes('edit')) {
      derivedTerms.add('edit');
      derivedTerms.add('attach_signed');
      derivedTerms.add('return');
    }
    if (invActions.includes('delete')) {
      derivedTerms.add('delete');
    }
  }
  base.terms = Array.from(derivedTerms);

  if (Array.isArray(base.branches)) {
    base.departments = [...base.branches];
  }

  return sanitizePermissions(base);
}

/**
 * Seeds default TI department and default access profiles (without overwriting
 * existing profiles) and backfills Users with null profileId or departmentId.
 */
export async function seedAndBackfillAccessControl(prisma: PrismaClient): Promise<void> {
  const tiDepartment = await prisma.department.upsert({
    where: { name: 'TI' },
    update: {},
    create: { name: 'TI' },
  });

  let legacyMatrix: Record<string, Record<string, unknown>> = {};
  try {
    const rbacSetting = await prisma.appSetting.findUnique({
      where: { key: 'RBAC_MATRIX' },
    });
    if (rbacSetting?.value) {
      const parsed = JSON.parse(rbacSetting.value);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        legacyMatrix = parsed;
      }
    }
  } catch (err) {
    console.warn('⚠️ Falha ao ler RBAC_MATRIX legada no backfill:', err);
  }

  const profileByRole = new Map<Role, { id: string; isSystemAdmin: boolean }>();

  for (const def of DEFAULT_PROFILES) {
    let profile = await prisma.accessProfile.findFirst({
      where: {
        OR: [{ legacyRole: def.legacyRole }, { name: def.name }],
      },
      select: { id: true, isSystemAdmin: true },
    });

    if (!profile) {
      const permissions = def.isSystemAdmin
        ? {}
        : buildBaselinePermissions(def.legacyRole, legacyMatrix[def.legacyRole]);

      profile = await prisma.accessProfile.create({
        data: {
          name: def.name,
          description: def.description,
          legacyRole: def.legacyRole,
          isSystemAdmin: def.isSystemAdmin,
          isSystemDefault: def.isSystemDefault,
          permissions,
        },
        select: { id: true, isSystemAdmin: true },
      });
    }

    profileByRole.set(def.legacyRole, profile);
  }

  // Migração idempotente única: substitui action legada 'create' em terms por 'return' (quando edit presente)
  const existingNonAdminProfiles = await prisma.accessProfile.findMany({
    where: { isSystemAdmin: false },
    select: { id: true, permissions: true },
  });

  for (const prof of existingNonAdminProfiles) {
    const permsObj =
      prof.permissions && typeof prof.permissions === 'object' && !Array.isArray(prof.permissions)
        ? (prof.permissions as Record<string, unknown>)
        : null;
    if (!permsObj) continue;

    const rawTerms = Array.isArray(permsObj.terms) ? permsObj.terms : null;
    if (!rawTerms || !rawTerms.includes('create')) continue;

    const invList = Array.isArray(permsObj.inventory) ? permsObj.inventory : [];
    const nextTerms = new Set(
      rawTerms.filter((a): a is string => typeof a === 'string' && a !== 'create')
    );
    if (nextTerms.has('edit') || invList.includes('edit')) {
      nextTerms.add('return');
    }

    const sanitized = sanitizePermissions({
      ...permsObj,
      terms: Array.from(nextTerms),
    });

    await prisma.accessProfile.update({
      where: { id: prof.id },
      data: { permissions: sanitized },
    });
  }

  const adminProfile = profileByRole.get('ADMIN');
  const fallbackProfile = profileByRole.get('APRENDIZ');

  const usersWithoutProfile = await prisma.user.findMany({
    where: { profileId: null },
    select: { id: true, role: true, isAdmin: true },
  });

  for (const user of usersWithoutProfile) {
    if (user.role === 'ADMIN' || user.isAdmin) {
      if (adminProfile) {
        await prisma.user.update({
          where: { id: user.id },
          data: {
            profileId: adminProfile.id,
            role: 'ADMIN',
            isAdmin: true,
          },
        });
      }
    } else {
      const target = profileByRole.get(user.role) || fallbackProfile;
      if (target) {
        await prisma.user.update({
          where: { id: user.id },
          data: {
            profileId: target.id,
            isAdmin: false,
          },
        });
      }
    }
  }

  await prisma.user.updateMany({
    where: { departmentId: null },
    data: { departmentId: tiDepartment.id },
  });
}

export async function seedAndBackfillPasswordVaults(prisma: PrismaClient): Promise<void> {
  const tiDepartment = await prisma.department.upsert({
    where: { name: 'TI' },
    update: {},
    create: { name: 'TI' },
  });

  let tiVault = await prisma.passwordVault.findFirst({
    where: {
      isShared: false,
      departmentId: tiDepartment.id,
    },
    orderBy: { createdAt: 'asc' },
  });

  if (!tiVault) {
    tiVault = await prisma.passwordVault.create({
      data: {
        name: 'Cofre TI',
        description: 'Cofre de credenciais do setor de TI',
        isShared: false,
        allDepartments: false,
        departmentId: tiDepartment.id,
      },
    });
  }

  await prisma.$executeRaw`
    UPDATE "PasswordCategory"
    SET "vaultId" = ${tiVault.id}
    WHERE "vaultId" IS NULL
  `;

  await prisma.$executeRaw`
    UPDATE "Password"
    SET "vaultId" = ${tiVault.id}
    WHERE "vaultId" IS NULL
  `;

  const [nullCatRows, nullPwdRows] = await Promise.all([
    prisma.$queryRaw<Array<{ count: bigint }>>`SELECT COUNT(*) AS count FROM "PasswordCategory" WHERE "vaultId" IS NULL`,
    prisma.$queryRaw<Array<{ count: bigint }>>`SELECT COUNT(*) AS count FROM "Password" WHERE "vaultId" IS NULL`,
  ]);

  const nullCatCount = Number(nullCatRows?.[0]?.count ?? 0);
  const nullPwdCount = Number(nullPwdRows?.[0]?.count ?? 0);

  if (nullCatCount === 0) {
    await prisma.$executeRawUnsafe(`ALTER TABLE "PasswordCategory" ALTER COLUMN "vaultId" SET NOT NULL;`);
  }
  if (nullPwdCount === 0) {
    await prisma.$executeRawUnsafe(`ALTER TABLE "Password" ALTER COLUMN "vaultId" SET NOT NULL;`);
  }

  const existingMembersCount = await prisma.passwordVaultMember.count({
    where: { vaultId: tiVault.id },
  });

  if (existingMembersCount === 0) {
    const tiUsers = await prisma.user.findMany({
      where: {
        status: 'ACTIVE',
        departmentId: tiDepartment.id,
      },
      include: {
        profile: {
          select: {
            isSystemAdmin: true,
            permissions: true,
          },
        },
      },
    });

    const membersToCreate: Array<{ vaultId: string; userId: string; role: VaultRole }> = [];

    for (const user of tiUsers) {
      if (!user.profile) continue;

      if (user.profile.isSystemAdmin === true) {
        membersToCreate.push({
          vaultId: tiVault.id,
          userId: user.id,
          role: 'MANAGER',
        });
        continue;
      }

      const pwdPerms = (user.profile.permissions as any)?.passwords;
      if (!Array.isArray(pwdPerms)) continue;

      if (
        pwdPerms.includes('create') ||
        pwdPerms.includes('edit') ||
        pwdPerms.includes('delete')
      ) {
        membersToCreate.push({
          vaultId: tiVault.id,
          userId: user.id,
          role: 'EDITOR',
        });
      } else if (pwdPerms.includes('view')) {
        membersToCreate.push({
          vaultId: tiVault.id,
          userId: user.id,
          role: 'VIEWER',
        });
      }
    }

    if (membersToCreate.length > 0) {
      await prisma.passwordVaultMember.createMany({
        data: membersToCreate,
        skipDuplicates: true,
      });
    }
  }
}

export async function ensureDatabaseSchema(prisma: PrismaClient): Promise<void> {
  try {
    await prisma.$executeRawUnsafe(IDEMPOTENT_SCHEMA_SYNC_SQL);
    await seedAndBackfillAccessControl(prisma);
    await seedAndBackfillPasswordVaults(prisma);
    await prisma.appSetting.upsert({
      where: { key: 'PRINTING_PAGE_PRICE' },
      update: {},
      create: {
        key: 'PRINTING_PAGE_PRICE',
        value: '0.03',
        description: 'Valor padrão de custo por página impressa (R$)',
      },
    });
    console.log('✅ Schema do banco de dados verificado e sincronizado com sucesso.');
  } catch (error) {
    console.error('⚠️ Aviso ao verificar schema automático no startup:', error);
  }
}
