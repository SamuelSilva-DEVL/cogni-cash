-- CreateTable
CREATE TABLE "recent_moviments" (
    "id" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "expenseKind" "expenseKind" NOT NULL,
    "transactionType" "transactionType" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "account_member_id" TEXT NOT NULL,

    CONSTRAINT "recent_moviments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "recent_moviments_account_member_id_key" ON "recent_moviments"("account_member_id");

-- AddForeignKey
ALTER TABLE "recent_moviments" ADD CONSTRAINT "recent_moviments_account_member_id_fkey" FOREIGN KEY ("account_member_id") REFERENCES "account_members"("id") ON DELETE CASCADE ON UPDATE CASCADE;
