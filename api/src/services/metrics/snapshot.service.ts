import { PrismaService } from "@/prisma/prisma.service"
import { isInstallmentActiveInMonth } from "@/utils/installment"
import { getPreviousMonthDateRange } from "@/utils/timezone-date"
import { Injectable } from "@nestjs/common"

@Injectable()
export class SnapshotService {
  constructor(private prisma: PrismaService) {}

  async createSnapshot(accountId: string, accountMemberId: string) {
    const { year, month, periodStart, periodEnd } = getPreviousMonthDateRange()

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
      ])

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

    const totals = {
      month,
      year,
      totalVariableExpenses: totalVariableExpenses._sum.amount ?? 0,
      totalFixedExpenses:
        Number(totalFixedExpenses._sum.amount ?? 0) + installmentTotal,
      totalSubscriptions: totalSubscriptions._sum.amount ?? 0,
      totalIncomes: totalIncomes._sum.amount ?? 0,
    }

    const snapshot = await this.prisma.snapshot.upsert({
      where: { accountMemberId },
      create: {
        accountMemberId,
        ...totals,
      },
      update: totals,
    })

    return snapshot
  }
}
