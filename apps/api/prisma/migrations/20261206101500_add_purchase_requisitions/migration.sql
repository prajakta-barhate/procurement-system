-- CreateEnum
CREATE TYPE "RequisitionStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'MANAGER_APPROVED', 'APPROVED', 'REJECTED', 'PO_CREATED', 'CANCELLED');

-- CreateTable
CREATE TABLE "purchase_requisitions" (
    "id" UUID NOT NULL,
    "number" TEXT NOT NULL,
    "requesterId" UUID NOT NULL,
    "departmentId" UUID NOT NULL,
    "requiredBy" DATE NOT NULL,
    "justification" TEXT NOT NULL,
    "preferredVendorId" UUID,
    "status" "RequisitionStatus" NOT NULL DEFAULT 'DRAFT',
    "totalAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "submittedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "purchase_requisitions_pkey" PRIMARY KEY ("id"),
    -- Hand-written (Prisma does not model checks).
    CONSTRAINT "purchase_requisitions_totalAmount_not_negative" CHECK ("totalAmount" >= 0)
);

-- CreateTable
CREATE TABLE "requisition_lines" (
    "id" UUID NOT NULL,
    "requisitionId" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "quantity" DECIMAL(12,3) NOT NULL,
    "estimatedUnitPrice" DECIMAL(12,2) NOT NULL,
    "lineTotal" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "requisition_lines_pkey" PRIMARY KEY ("id"),
    -- Hand-written (Prisma does not model checks).
    CONSTRAINT "requisition_lines_quantity_positive" CHECK ("quantity" > 0),
    CONSTRAINT "requisition_lines_estimatedUnitPrice_positive" CHECK ("estimatedUnitPrice" > 0)
);

-- CreateTable
CREATE TABLE "document_sequences" (
    "prefix" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "lastValue" INTEGER NOT NULL,

    CONSTRAINT "document_sequences_pkey" PRIMARY KEY ("prefix","year"),
    CONSTRAINT "document_sequences_lastValue_not_negative" CHECK ("lastValue" >= 0)
);

-- CreateIndex
CREATE UNIQUE INDEX "purchase_requisitions_number_key" ON "purchase_requisitions"("number");

-- CreateIndex
CREATE INDEX "purchase_requisitions_status_createdAt_idx" ON "purchase_requisitions"("status", "createdAt");

-- CreateIndex
CREATE INDEX "purchase_requisitions_requesterId_createdAt_idx" ON "purchase_requisitions"("requesterId", "createdAt");

-- CreateIndex
CREATE INDEX "purchase_requisitions_departmentId_createdAt_idx" ON "purchase_requisitions"("departmentId", "createdAt");

-- CreateIndex
CREATE INDEX "purchase_requisitions_createdAt_idx" ON "purchase_requisitions"("createdAt");

-- CreateIndex
CREATE INDEX "requisition_lines_itemId_idx" ON "requisition_lines"("itemId");

-- CreateIndex
CREATE UNIQUE INDEX "requisition_lines_requisitionId_itemId_key" ON "requisition_lines"("requisitionId", "itemId");

-- AddForeignKey
ALTER TABLE "purchase_requisitions" ADD CONSTRAINT "purchase_requisitions_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_requisitions" ADD CONSTRAINT "purchase_requisitions_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_requisitions" ADD CONSTRAINT "purchase_requisitions_preferredVendorId_fkey" FOREIGN KEY ("preferredVendorId") REFERENCES "vendors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "requisition_lines" ADD CONSTRAINT "requisition_lines_requisitionId_fkey" FOREIGN KEY ("requisitionId") REFERENCES "purchase_requisitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "requisition_lines" ADD CONSTRAINT "requisition_lines_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
