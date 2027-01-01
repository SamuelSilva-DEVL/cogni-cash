import { Injectable } from "@nestjs/common"
import { type UserPayload } from "@/auth/jwt.strategy"
import { PrismaService } from "@/prisma/prisma.service"
import { AccountContextService } from "@/services/account-context.service"
import { EnsureRecurringTransactionsService } from "@/services/recurring/ensure-recurring-transactions.service"
import { moneyToCents } from "@/services/analyst/money"
import {
  calendarDateInSaoPaulo,
  formatIsoDate,
} from "@/utils/timezone-date"
import {
  buildFinancialHealth,
  resolveRequestedPeriod,
} from "./calculate-financial-health"
import type { HealthKind, HealthLedgerEntry } from "./types"

function periodKey(year: number, month: number) {
  return `${year}-${String(month).padStart(2, "0")}`
}

function isoDate(date: Date) {
  return formatIsoDate(calendarDateInSaoPaulo(date))
}

function periodFromDate(date: Date) {
  const calendar = calendarDateInSaoPaulo(date)
  return periodKey(calendar.year, calendar.month)
}

function ledgerKind(transaction: {
  type: "EXPENSE" | "INCOME" | "SUBSCRIPTION"
  expenseKind: "FIXED" | "VARIABLE" | "INSTALLMENT" | null
  recurrence: "ONCE" | "MONTHLY" | null
}): HealthKind {
  if (transaction.type === "INCOME") {
    return transaction.recurrence === "MONTHLY"
      ? "INCOME_RECURRING"
      : "INCOME_ONE_TIME"
  }

  if (transaction.type === "SUBSCRIPTION") return "SUBSCRIPTION"
  if (transaction.expenseKind === "FIXED") return "FIXED"
  if (transaction.expenseKind === "INSTALLMENT") return "INSTALLMENT"
  return "VARIABLE"
}

@Injectable()
export class FinancialHealthService {
  constructor(
    private prisma: PrismaService,
    private accountContext: AccountContextService,
    private recurring: EnsureRecurringTransactionsService,
  ) {}

  async report(user: UserPayload, period?: string) {
    const account = await this.accountContext.resolve(user)
    const now = new Date()
    const described = resolveRequestedPeriod(period, now)

    await this.recurring.ensureUpTo(
      account.accountId,
      described.year,
      described.month,
    )

    const [transactions, budgets, goals] = await Promise.all([
      this.prisma.transaction.findMany({
        where: {
          accountId: account.accountId,
          OR: [
            {
              periodYear: described.year,
              periodMonth: described.month,
            },
            { type: "SUBSCRIPTION" },
            { type: "INCOME", recurrence: "MONTHLY" },
            {
              type: "EXPENSE",
              expenseKind: { in: ["FIXED", "INSTALLMENT"] },
            },
          ],
        },
        select: {
          seriesId: true,
          type: true,
          expenseKind: true,
          recurrence: true,
          amount: true,
          installmentAmount: true,
          date: true,
          installmentStartsAt: true,
          installmentEndsAt: true,
          categoryId: true,
          periodYear: true,
          periodMonth: true,
        },
      }),
      this.prisma.budget.findMany({
        where: {
          accountId: account.accountId,
          month: described.month,
          year: described.year,
        },
        select: {
          categoryId: true,
          limit: true,
          category: { select: { name: true } },
        },
      }),
      this.prisma.goal.findMany({
        where: { accountId: account.accountId },
        select: {
          id: true,
          title: true,
          targetAmount: true,
          currentAmount: true,
          deadline: true,
          createdAt: true,
        },
      }),
    ])

    const entries: HealthLedgerEntry[] = transactions.map((transaction) => {
      const kind = ledgerKind(transaction)
      const rowPeriod = periodKey(
        transaction.periodYear,
        transaction.periodMonth,
      )

      return {
        seriesId: transaction.seriesId,
        kind,
        amountCents: moneyToCents(transaction.amount),
        installmentAmountCents:
          transaction.installmentAmount == null
            ? null
            : moneyToCents(transaction.installmentAmount),
        date: isoDate(transaction.date),
        startPeriod:
          kind === "INSTALLMENT" && transaction.installmentStartsAt
            ? periodFromDate(transaction.installmentStartsAt)
            : rowPeriod,
        // Fixed, subscription and monthly income have no end column.
        // Installments end on installmentEndsAt.
        endPeriod:
          kind === "INSTALLMENT" && transaction.installmentEndsAt
            ? periodFromDate(transaction.installmentEndsAt)
            : null,
        categoryId: transaction.categoryId,
        period: rowPeriod,
      }
    })

    return buildFinancialHealth({
      period: described,
      entries,
      budgets: budgets.map((budget) => ({
        categoryId: budget.categoryId,
        name: budget.category.name,
        limitCents: moneyToCents(budget.limit),
      })),
      goals: goals.map((goal) => ({
        id: goal.id,
        name: goal.title,
        targetCents: moneyToCents(goal.targetAmount),
        currentCents: moneyToCents(goal.currentAmount),
        startedAt: isoDate(goal.createdAt),
        deadline: goal.deadline ? isoDate(goal.deadline) : null,
      })),
      generatedAt: now.toISOString(),
    })
  }
}
