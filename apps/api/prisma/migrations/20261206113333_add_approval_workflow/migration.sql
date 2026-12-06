-- CreateEnum
CREATE TYPE "ApprovalActionType" AS ENUM ('SUBMIT', 'RESUBMIT', 'MANAGER_APPROVE', 'FINANCE_APPROVE', 'REJECT', 'CANCEL', 'PO_CREATE');

-- AlterTable
ALTER TABLE "purchase_requisitions" ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "statusChangedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "approval_actions" (
    "id" UUID NOT NULL,
    "requisitionId" UUID NOT NULL,
    "actorId" UUID NOT NULL,
    "action" "ApprovalActionType" NOT NULL,
    "fromStatus" "RequisitionStatus" NOT NULL,
    "toStatus" "RequisitionStatus" NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "approval_actions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "approval_actions_requisitionId_createdAt_idx" ON "approval_actions"("requisitionId", "createdAt");

-- CreateIndex
CREATE INDEX "approval_actions_actorId_idx" ON "approval_actions"("actorId");

-- CreateIndex
CREATE INDEX "purchase_requisitions_status_statusChangedAt_idx" ON "purchase_requisitions"("status", "statusChangedAt");

-- AddForeignKey
ALTER TABLE "approval_actions" ADD CONSTRAINT "approval_actions_requisitionId_fkey" FOREIGN KEY ("requisitionId") REFERENCES "purchase_requisitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_actions" ADD CONSTRAINT "approval_actions_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Existing requisitions: their status last changed when they were submitted, or created.
UPDATE "purchase_requisitions" SET "statusChangedAt" = COALESCE("submittedAt", "createdAt");
