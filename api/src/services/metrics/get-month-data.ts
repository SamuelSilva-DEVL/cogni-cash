import { PrismaService } from "@/prisma/prisma.service";
import { EnsureRecurringTransactionsService } from "@/services/recurring/ensure-recurring-transactions.service";
import { type MonthDateRange } from "@/utils/timezone-date";
import { Injectable } from "@nestjs/common";

@Injectable()
export class GetMonthDataService {
  constructor(
    private prisma: PrismaService,
    private recurring: EnsureRecurringTransactionsService,
  ) {}

  async getMonthData(accountId: string, range: MonthDateRange) {
    const { year, month, periodStart, periodEnd } = range;
    await this.recurring.ensureUpTo(accountId, year, month);

    const [
      totalVariableExpenses,
      totalFixedExpenses,
      totalSubscriptions,
      totalIncomes,
      installments,
    ] =
      await Promise.all([
        this.prisma.transaction.aggregate({
          where: {
            accountId,
            type: "EXPENSE",
            expenseKind: "VARIABLE",
            date: {
              gte: periodStart,
              lte: periodEnd,
            },
          },
          _sum: { amount: true },
          _count: { _all: true },
        }),
        this.prisma.transaction.aggregate({
          where: {
            accountId,
            type: "EXPENSE",
            expenseKind: "FIXED",
            date: {
              gte: periodStart,
              lte: periodEnd,
            },
          },
          _sum: { amount: true },
          _count: { _all: true },
        }),
        this.prisma.transaction.aggregate({
          where: {
            accountId,
            type: "SUBSCRIPTION",
            date: {
              gte: periodStart,
              lte: periodEnd,
            },
          },
          _sum: { amount: true },
          _count: { _all: true },
        }),
        this.prisma.transaction.aggregate({
          where: {
            accountId,
            type: "INCOME",
            date: {
              gte: periodStart,
              lte: periodEnd,
            },
          },
          _sum: { amount: true },
          _count: { _all: true },
        }),
        this.prisma.transaction.aggregate({
          where: {
            accountId,
            type: "EXPENSE",
            expenseKind: "INSTALLMENT",
            date: {
              gte: periodStart,
              lte: periodEnd,
            },
          },
          _sum: { installmentAmount: true },
        }),
      ]);

    const installmentTotal = Number(installments._sum.installmentAmount ?? 0)

    const subscriptionTotal = Number(totalSubscriptions._sum.amount ?? 0);
    const fixedTotal =
      Number(totalFixedExpenses._sum.amount ?? 0) + installmentTotal
    const totalRest =
      Number(totalIncomes._sum.amount ?? 0) -
      (Number(totalVariableExpenses._sum.amount ?? 0) +
        fixedTotal +
        subscriptionTotal);

    return {
      totalVariableExpenses: Number(totalVariableExpenses._sum.amount ?? 0),
      totalFixedExpenses: fixedTotal,
      totalSubscriptions: subscriptionTotal,
      totalIncomes: Number(totalIncomes._sum.amount ?? 0),
      totalRest: totalRest,
    };
  }
}
