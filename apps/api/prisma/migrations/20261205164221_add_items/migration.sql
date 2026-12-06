-- CreateEnum
CREATE TYPE "UnitOfMeasure" AS ENUM ('NOS', 'KG', 'LITRE', 'METRE', 'BOX', 'SET', 'PACK', 'REAM');

-- CreateEnum
CREATE TYPE "ItemCategory" AS ENUM ('IT_HARDWARE', 'STATIONERY', 'FURNITURE', 'ELECTRICAL', 'HOUSEKEEPING', 'PANTRY');

-- CreateTable
CREATE TABLE "items" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    -- ICU root collation: names sort regardless of case, as for vendors (ADR-020).
    "name" TEXT COLLATE "und-x-icu" NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "category" "ItemCategory" NOT NULL,
    "unitOfMeasure" "UnitOfMeasure" NOT NULL,
    "estimatedUnitPrice" DECIMAL(12,2) NOT NULL,
    "status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE',
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "items_pkey" PRIMARY KEY ("id"),
    -- Hand-written (Prisma does not model checks): a price is always above zero.
    CONSTRAINT "items_estimatedUnitPrice_positive" CHECK ("estimatedUnitPrice" > 0)
);

-- CreateIndex
CREATE UNIQUE INDEX "items_code_key" ON "items"("code");

-- CreateIndex
CREATE INDEX "items_deletedAt_status_category_idx" ON "items"("deletedAt", "status", "category");

-- CreateIndex
CREATE INDEX "items_name_idx" ON "items"("name");
