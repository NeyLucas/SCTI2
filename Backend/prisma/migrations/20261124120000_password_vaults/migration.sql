-- CreateEnum
DO $$
BEGIN
    CREATE TYPE "VaultRole" AS ENUM ('MANAGER', 'EDITOR', 'VIEWER');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateTable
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

-- CreateTable
CREATE TABLE IF NOT EXISTS "PasswordVaultDepartment" (
    "id" TEXT NOT NULL,
    "vaultId" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PasswordVaultDepartment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "PasswordVaultMember" (
    "id" TEXT NOT NULL,
    "vaultId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "VaultRole" NOT NULL DEFAULT 'VIEWER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PasswordVaultMember_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "PasswordCategory" ADD COLUMN IF NOT EXISTS "vaultId" TEXT;
ALTER TABLE "Password" ADD COLUMN IF NOT EXISTS "vaultId" TEXT;

-- DropIndex
DROP INDEX IF EXISTS "PasswordCategory_name_key";

-- CreateIndex
CREATE INDEX IF NOT EXISTS "PasswordVault_departmentId_idx" ON "PasswordVault"("departmentId");
CREATE INDEX IF NOT EXISTS "PasswordVault_isShared_idx" ON "PasswordVault"("isShared");

CREATE UNIQUE INDEX IF NOT EXISTS "PasswordVaultDepartment_vaultId_departmentId_key" ON "PasswordVaultDepartment"("vaultId", "departmentId");
CREATE INDEX IF NOT EXISTS "PasswordVaultDepartment_departmentId_idx" ON "PasswordVaultDepartment"("departmentId");

CREATE UNIQUE INDEX IF NOT EXISTS "PasswordVaultMember_vaultId_userId_key" ON "PasswordVaultMember"("vaultId", "userId");
CREATE INDEX IF NOT EXISTS "PasswordVaultMember_userId_idx" ON "PasswordVaultMember"("userId");
CREATE INDEX IF NOT EXISTS "PasswordVaultMember_vaultId_idx" ON "PasswordVaultMember"("vaultId");

CREATE UNIQUE INDEX IF NOT EXISTS "PasswordCategory_name_vaultId_key" ON "PasswordCategory"("name", "vaultId");
CREATE INDEX IF NOT EXISTS "PasswordCategory_vaultId_idx" ON "PasswordCategory"("vaultId");

CREATE INDEX IF NOT EXISTS "Password_vaultId_idx" ON "Password"("vaultId");
CREATE INDEX IF NOT EXISTS "Password_categoryId_idx" ON "Password"("categoryId");

-- AddForeignKey
DO $$
BEGIN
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
END $$;
