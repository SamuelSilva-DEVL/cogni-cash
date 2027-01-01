import { type Transaction } from "@/generated/prisma/client";
import { PrismaService } from "@/prisma/prisma.service";
import { Injectable } from "@nestjs/common";

type RecentMovimentSource = Pick<
  Transaction,
  "description" | "amount" | "date" | "type" | "expenseKind"
>;

@Injectable()
export class CreateMovimentDataService {
  constructor(private prisma: PrismaService) {}

  async execute(transaction: RecentMovimentSource, accountMemberId: string) {
    return this.prisma.recentMoviment.create({
      data: {
        description: transaction.description,
        amount: transaction.amount,
        date: transaction.date,
        expenseKind: transaction.expenseKind,
        transactionType: transaction.type,
        accountMemberId,
      },
    });
  }
}
