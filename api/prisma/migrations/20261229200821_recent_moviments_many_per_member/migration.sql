-- DropIndex
DROP INDEX "recent_moviments_account_member_id_key";

-- AlterTable
ALTER TABLE "recent_moviments" ALTER COLUMN "expenseKind" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "recent_moviments_account_member_id_date_idx" ON "recent_moviments"("account_member_id", "date");
