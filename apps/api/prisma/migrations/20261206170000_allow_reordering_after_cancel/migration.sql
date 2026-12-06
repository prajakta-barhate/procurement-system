-- AlterEnum
ALTER TYPE "ApprovalActionType" ADD VALUE 'PO_CANCEL';

-- DropIndex
DROP INDEX "purchase_order_lines_requisitionLineId_key";

-- DropIndex
DROP INDEX "purchase_orders_requisitionId_key";

-- CreateIndex
CREATE INDEX "purchase_order_lines_requisitionLineId_idx" ON "purchase_order_lines"("requisitionLineId");

-- CreateIndex
CREATE INDEX "purchase_orders_requisitionId_idx" ON "purchase_orders"("requisitionId");

