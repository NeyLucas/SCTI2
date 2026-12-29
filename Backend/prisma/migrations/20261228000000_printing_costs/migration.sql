-- CreateEnum
CREATE TYPE "PrintingRecordType" AS ENUM ('CONSUMPTION', 'COMANDA');

-- CreateTable
CREATE TABLE "Printer" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "serialNumber" TEXT NOT NULL,
    "sector" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Printer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrintingMonthlyBatch" (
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

-- CreateTable
CREATE TABLE "PrintingEntry" (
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

-- CreateIndex
CREATE UNIQUE INDEX "Printer_serialNumber_key" ON "Printer"("serialNumber");
CREATE INDEX "Printer_active_idx" ON "Printer"("active");
CREATE INDEX "Printer_sector_idx" ON "Printer"("sector");

-- CreateIndex
CREATE UNIQUE INDEX "PrintingMonthlyBatch_referenceMonth_key" ON "PrintingMonthlyBatch"("referenceMonth");
CREATE INDEX "PrintingMonthlyBatch_referenceMonth_idx" ON "PrintingMonthlyBatch"("referenceMonth");
CREATE INDEX "PrintingMonthlyBatch_createdAt_idx" ON "PrintingMonthlyBatch"("createdAt");

-- CreateIndex
CREATE INDEX "PrintingEntry_batchId_idx" ON "PrintingEntry"("batchId");
CREATE INDEX "PrintingEntry_printerId_idx" ON "PrintingEntry"("printerId");
CREATE INDEX "PrintingEntry_type_idx" ON "PrintingEntry"("type");

-- AddForeignKey
ALTER TABLE "PrintingMonthlyBatch" ADD CONSTRAINT "PrintingMonthlyBatch_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PrintingEntry" ADD CONSTRAINT "PrintingEntry_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "PrintingMonthlyBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PrintingEntry" ADD CONSTRAINT "PrintingEntry_printerId_fkey" FOREIGN KEY ("printerId") REFERENCES "Printer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
