-- AlterTable
ALTER TABLE "approval_actions" ADD COLUMN     "number" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "approval_actions_number_key" ON "approval_actions"("number");

