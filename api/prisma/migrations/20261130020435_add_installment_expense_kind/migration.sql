-- AlterEnum
ALTER TYPE "expenseKind" ADD VALUE 'INSTALLMENT';

-- AlterTable
ALTER TABLE "transactions" ADD COLUMN     "installment_amount" DECIMAL(10,2),
ADD COLUMN     "installment_ends_at" TIMESTAMP(3),
ADD COLUMN     "installment_starts_at" TIMESTAMP(3);
