import { PrismaService } from "@/prisma/prisma.service";
import { isInstallmentActiveInMonth } from "@/utils/installment";
import { getCurrentMonthDateRange } from "@/utils/timezone-date";
import { Injectable } from "@nestjs/common";

@Injectable()
export class GetCurrentMonthDataService {
  constructor(private prisma: PrismaService) {}

  async getCurrentMonthData(accountId: string) {
    const { year, month, periodStart, periodEnd } = getCurrentMonthDateRange();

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
        this.prisma.transaction.findMany({
          where: {
            accountId,
            type: "EXPENSE",
            expenseKind: "INSTALLMENT",
            installmentStartsAt: { not: null },
            installmentEndsAt: { not: null },
            installmentAmount: { not: null },
          },
          select: {
            installmentStartsAt: true,
            installmentEndsAt: true,
            installmentAmount: true,
          },
        }),
      ]);

    const installmentTotal = installments.reduce((sum, txn) => {
      if (
        !txn.installmentStartsAt ||
        !txn.installmentEndsAt ||
        txn.installmentAmount == null
      ) {
        return sum
      }

      if (
        !isInstallmentActiveInMonth(
          txn.installmentStartsAt,
          txn.installmentEndsAt,
          year,
          month,
        )
      ) {
        return sum
      }

      return sum + Number(txn.installmentAmount)
    }, 0)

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
