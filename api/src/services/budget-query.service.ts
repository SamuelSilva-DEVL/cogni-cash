import { Injectable } from "@nestjs/common"
import { PrismaService } from "@/prisma/prisma.service"
import { isInstallmentActiveInMonth } from "@/utils/installment"
import {
  computeBudgetProgress,
  getMonthDateRange,
} from "./budget-progress.service"

@Injectable()
export class BudgetQueryService {
  constructor(private prisma: PrismaService) {}

  async listWithProgress(accountId: string, month: number, year: number) {
    const categories = await this.prisma.category.findMany({
      where: { accountId },
      orderBy: { name: "asc" },
    })

    const budgets = await this.prisma.budget.findMany({
      where: { accountId, month, year },
    })

    const budgetByCategory = new Map(
      budgets.map((budget) => [budget.categoryId, budget]),
    )

    const { periodStart, periodEnd } = getMonthDateRange(month, year)

    const [expenseTotals, installments] = await Promise.all([
      this.prisma.transaction.groupBy({
        by: ["categoryId"],
        where: {
          accountId,
          type: "EXPENSE",
          expenseKind: { in: ["FIXED", "VARIABLE"] },
          categoryId: { not: null },
          date: {
            gte: periodStart,
            lte: periodEnd,
          },
        },
        _sum: {
          amount: true,
        },
      }),
      this.prisma.transaction.findMany({
        where: {
          accountId,
          type: "EXPENSE",
          expenseKind: "INSTALLMENT",
          categoryId: { not: null },
          installmentStartsAt: { not: null },
          installmentEndsAt: { not: null },
          installmentAmount: { not: null },
        },
        select: {
          categoryId: true,
          installmentStartsAt: true,
          installmentEndsAt: true,
          installmentAmount: true,
        },
      }),
    ])

    const spentByCategory = new Map(
      expenseTotals.map((item) => [
        item.categoryId,
        Number(item._sum.amount ?? 0),
      ]),
    )

    for (const txn of installments) {
      if (
        !txn.categoryId ||
        !txn.installmentStartsAt ||
        !txn.installmentEndsAt ||
        txn.installmentAmount == null
      ) {
        continue
      }

      if (
        !isInstallmentActiveInMonth(
          txn.installmentStartsAt,
          txn.installmentEndsAt,
          year,
          month,
        )
      ) {
        continue
      }

      const current = spentByCategory.get(txn.categoryId) ?? 0
      spentByCategory.set(
        txn.categoryId,
        current + Number(txn.installmentAmount),
      )
    }

    const items = categories.map((category) => {
      const budget = budgetByCategory.get(category.id)
      const limit = budget ? Number(budget.limit) : null
      const spent = spentByCategory.get(category.id) ?? 0
      const progress = computeBudgetProgress(limit, spent)

      return {
        budgetId: budget?.id ?? null,
        categoryId: category.id,
        categoryName: category.name,
        month,
        year,
        ...progress,
      }
    })

    return { month, year, items }
  }
}
