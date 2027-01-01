import { describe, expect, it } from "vitest"
import { formatBrlFromCents } from "../analyst/money"
import {
  buildFinancialHealth,
  describePeriod,
  resolveRequestedPeriod,
} from "./calculate-financial-health"
import type {
  FinancialHealthReport,
  HealthBudgetInput,
  HealthGoalInput,
  HealthLedgerEntry,
} from "./types"

const JUNE = describePeriod(2026, 6, new Date("2026-06-15T15:00:00.000Z"))
const JULY = describePeriod(2026, 7, new Date("2026-07-01T15:00:00.000Z"))
const GENERATED_AT = "2026-06-15T15:00:00.000Z"

function entry(
  overrides: Partial<HealthLedgerEntry> &
    Pick<HealthLedgerEntry, "seriesId" | "kind">,
): HealthLedgerEntry {
  return {
    amountCents: 0,
    installmentAmountCents: null,
    date: "2026-01-05",
    startPeriod: "2026-01",
    endPeriod: null,
    categoryId: null,
    period: "2026-01",
    ...overrides,
  }
}

function report(input: {
  period?: typeof JUNE
  entries?: HealthLedgerEntry[]
  budgets?: HealthBudgetInput[]
  goals?: HealthGoalInput[]
  generatedAt?: string
}) {
  return buildFinancialHealth({
    period: input.period ?? JUNE,
    entries: input.entries ?? [],
    budgets: input.budgets ?? [],
    goals: input.goals ?? [],
    generatedAt: input.generatedAt ?? GENERATED_AT,
  })
}

describe("financial health", () => {
  it("uses the civil month in America/Sao_Paulo", () => {
    expect(JUNE).toEqual({
      year: 2026,
      month: 6,
      start: "2026-06-01",
      end: "2026-06-30",
      referenceDate: "2026-06-15",
      daysElapsed: 15,
      daysTotal: 30,
    })

    const beforeMidnight = resolveRequestedPeriod(
      undefined,
      new Date("2026-12-01T02:00:00.000Z"),
    )
    expect(beforeMidnight.start).toBe("2026-11-01")
    expect(beforeMidnight.referenceDate).toBe("2026-11-30")
    expect(beforeMidnight.daysElapsed).toBe(30)
    expect(beforeMidnight.daysTotal).toBe(30)

    const future = describePeriod(2026, 12, new Date("2026-11-30T15:00:00.000Z"))
    expect(future.daysElapsed).toBe(0)
    expect(future.referenceDate).toBe("2026-12-01")
  })

  it("redistributes weights when the month has no income", () => {
    const result = report({
      entries: [
        entry({
          seriesId: "market",
          kind: "VARIABLE",
          amountCents: 15000,
          date: "2026-06-10",
          startPeriod: "2026-06",
          period: "2026-06",
          categoryId: "cat-mercado",
        }),
      ],
      budgets: [{ categoryId: "cat-mercado", name: "Mercado", limitCents: 10000 }],
      goals: [
        {
          id: "goal-reserva",
          name: "Reserva",
          targetCents: 100000,
          currentCents: 100000,
          startedAt: "2026-01-01",
          deadline: "2026-12-31",
        },
      ],
    })

    expect(
      result.dimensions.map((dimension) => [
        dimension.key,
        dimension.score,
        dimension.weight,
      ]),
    ).toEqual([
      ["SAVINGS", null, 0],
      ["COMMITMENT", null, 0],
      ["LIMITS", 0, 0.5],
      ["GOALS", 100, 0.5],
    ])
    expect(result.score).toEqual({ value: 50, status: "ATENCAO" })
    expect(result.summary.savingsRate).toBeNull()
    expect(result.commitments.committedRatio).toBeNull()
    expect(result.commitments.installmentRatio).toBeNull()
    expect(result.commitments.installmentStatus).toBeNull()
    expect(result.meta.missingData).toEqual(["INCOME", "RECURRING_INCOME"])
    expect(result.insights.map((insight) => insight.code)).toEqual([
      "LIMIT_EXCEEDED",
      "NEGATIVE_BALANCE",
      "NO_INCOME",
    ])
    expect(result.insights[2]?.message).toBe(
      "Não há receitas lançadas neste mês.",
    )
  })

  it("counts the closing installment month and ignores a plan that has not started", () => {
    const entries = [
      entry({
        seriesId: "sofa",
        kind: "INSTALLMENT",
        amountCents: 60000,
        installmentAmountCents: 10000,
        date: "2026-01-10",
        startPeriod: "2026-01",
        // Ends on 2026-06-15, still inside June.
        endPeriod: "2026-06",
        period: "2026-01",
      }),
      entry({
        seriesId: "tv",
        kind: "INSTALLMENT",
        amountCents: 300000,
        installmentAmountCents: 50000,
        date: "2026-06-02",
        startPeriod: "2026-08",
        endPeriod: "2026-12",
        period: "2026-06",
      }),
      entry({
        seriesId: "july-market",
        kind: "VARIABLE",
        amountCents: 99900,
        date: "2026-07-01",
        startPeriod: "2026-07",
        period: "2026-07",
      }),
      entry({
        seriesId: "june-bonus",
        kind: "INCOME_ONE_TIME",
        amountCents: 2500,
        date: "2026-06-20",
        startPeriod: "2026-06",
        period: "2026-06",
      }),
      entry({
        seriesId: "may-bonus",
        kind: "INCOME_ONE_TIME",
        amountCents: 9000,
        date: "2026-05-02",
        startPeriod: "2026-05",
        period: "2026-05",
      }),
    ]

    const june = report({ entries })
    expect(june.summary.expenses.byType.INSTALLMENT).toBe(100)
    expect(june.summary.expenses.byType.VARIABLE).toBe(0)
    expect(june.summary.income.oneTime).toBe(25)
    expect(june.summary.income.recurring).toBe(0)
    expect(june.commitments.futureInstallments).toEqual({
      monthlyAmount: 500,
      remainingTotal: 2500,
      lastInstallmentPeriod: "2026-12",
    })

    const july = report({
      period: JULY,
      entries,
      generatedAt: "2026-07-01T15:00:00.000Z",
    })
    expect(july.summary.expenses.byType.INSTALLMENT).toBe(0)
    expect(july.summary.income.oneTime).toBe(0)
  })

  it("ignores a recurrence that ended before the month", () => {
    const result = report({
      entries: [
        entry({
          seriesId: "salary",
          kind: "INCOME_RECURRING",
          amountCents: 100000,
        }),
        entry({
          seriesId: "old-bonus",
          kind: "INCOME_RECURRING",
          amountCents: 80000,
          endPeriod: "2026-02",
        }),
        entry({
          seriesId: "old-rent",
          kind: "FIXED",
          amountCents: 20000,
          endPeriod: "2026-04",
        }),
        entry({
          seriesId: "internet",
          kind: "FIXED",
          amountCents: 30000,
        }),
        entry({
          seriesId: "old-stream",
          kind: "SUBSCRIPTION",
          amountCents: 9000,
          endPeriod: "2026-03",
        }),
        entry({
          seriesId: "netflix",
          kind: "SUBSCRIPTION",
          amountCents: 4500,
        }),
        entry({
          seriesId: "july-rent",
          kind: "FIXED",
          amountCents: 77700,
          date: "2026-07-01",
          startPeriod: "2026-07",
          period: "2026-07",
        }),
      ],
    })

    expect(result.summary.income).toEqual({
      total: 1000,
      recurring: 1000,
      oneTime: 0,
    })
    expect(result.summary.expenses.byType).toEqual({
      FIXED: 300,
      VARIABLE: 0,
      SUBSCRIPTION: 45,
      INSTALLMENT: 0,
    })
    expect(result.summary.expenses.total).toBe(345)
    expect(result.commitments.committedMonthly).toBe(345)
    expect(result.commitments.committedRatio).toBe(0.345)
  })

  it("flags an exceeded limit and a limit at 80%", () => {
    const result = report({
      entries: [
        entry({
          seriesId: "market",
          kind: "VARIABLE",
          amountCents: 15000,
          date: "2026-06-10",
          startPeriod: "2026-06",
          period: "2026-06",
          categoryId: "cat-mercado",
        }),
        entry({
          seriesId: "bus",
          kind: "VARIABLE",
          amountCents: 8000,
          date: "2026-06-11",
          startPeriod: "2026-06",
          period: "2026-06",
          categoryId: "cat-transporte",
        }),
        entry({
          seriesId: "bus-app",
          kind: "SUBSCRIPTION",
          amountCents: 5000,
          categoryId: "cat-transporte",
        }),
      ],
      budgets: [
        { categoryId: "cat-mercado", name: "Mercado", limitCents: 10000 },
        { categoryId: "cat-transporte", name: "Transporte", limitCents: 10000 },
      ],
    })

    expect(result.limits.items).toEqual([
      {
        categoryId: "cat-mercado",
        name: "Mercado",
        limit: 100,
        spent: 150,
        usageRatio: 1.5,
        status: "EXCEEDED",
      },
      {
        categoryId: "cat-transporte",
        name: "Transporte",
        limit: 100,
        spent: 80,
        usageRatio: 0.8,
        status: "WARNING",
      },
    ])
    expect(result.limits.withinLimitRatio).toBe(0.5)
    expect(result.summary.expenses.byType.SUBSCRIPTION).toBe(50)
    expect(result.insights.map((insight) => insight.code)).toContain(
      "LIMIT_EXCEEDED",
    )
    expect(result.insights.map((insight) => insight.code)).toContain(
      "LIMIT_WARNING",
    )
    expect(
      result.insights.find((insight) => insight.code === "LIMIT_WARNING")
        ?.message,
    ).toBe("O limite de Transporte já consumiu 80% do teto.")
  })

  it("scores a finished goal, a goal on pace, and a late goal", () => {
    const result = report({
      period: JULY,
      generatedAt: "2026-07-01T15:00:00.000Z",
      goals: [
        {
          id: "goal-reserva",
          name: "Reserva",
          targetCents: 100000,
          currentCents: 100000,
          startedAt: "2026-01-01",
          deadline: "2026-12-31",
        },
        {
          id: "goal-viagem",
          name: "Viagem",
          targetCents: 100000,
          currentCents: 49725,
          startedAt: "2026-01-01",
          deadline: "2026-12-31",
        },
        {
          id: "goal-carro",
          name: "Carro",
          targetCents: 100000,
          currentCents: 10000,
          startedAt: "2026-01-01",
          deadline: "2026-12-31",
        },
      ],
    })

    expect(result.goals.items.map((goal) => [goal.name, goal.status])).toEqual([
      ["Carro", "ATRASADA"],
      ["Reserva", "CONCLUIDA"],
      ["Viagem", "NO_RITMO"],
    ])
    expect(result.goals.items[0]).toMatchObject({
      progressRatio: 0.1,
      expectedRatio: 0.4973,
      requiredMonthly: 150,
    })
    expect(result.goals.items[2]).toMatchObject({
      progressRatio: 0.4973,
      expectedRatio: 0.4973,
      requiredMonthly: 83.79,
    })
    expect(result.dimensions.find((dimension) => dimension.key === "GOALS")).toMatchObject({
      score: 73,
      status: "ESTAVEL",
    })
    expect(result.insights.some((insight) => insight.code === "GOAL_BEHIND")).toBe(
      true,
    )
    expect(
      result.insights.find((insight) => insight.code === "GOAL_BEHIND")?.refs,
    ).toEqual(["goal-carro"])
  })

  it("returns SEM_DADOS when the user has nothing", () => {
    const result = report({})

    expect(result.score).toEqual({ value: null, status: "SEM_DADOS" })
    expect(
      result.dimensions.every(
        (dimension) => dimension.score === null && dimension.weight === 0,
      ),
    ).toBe(true)
    expect(result.meta.missingData).toEqual([
      "INCOME",
      "RECURRING_INCOME",
      "LIMITS",
      "GOALS",
    ])
    expect(result.summary.savingsRate).toBeNull()
    expect(result.limits.withinLimitRatio).toBeNull()
    expect(result.commitments.installmentRatio).toBeNull()
    expect(result.insights.map((insight) => insight.code)).toEqual(["NO_INCOME"])
  })

  it("keeps installments healthy up to 15% and warns above that", () => {
    const healthy = report({
      entries: [
        entry({
          seriesId: "salary",
          kind: "INCOME_RECURRING",
          amountCents: 100000,
        }),
        entry({
          seriesId: "sofa",
          kind: "INSTALLMENT",
          amountCents: 180000,
          installmentAmountCents: 15000,
          endPeriod: "2026-12",
        }),
      ],
    })

    expect(healthy.commitments.installmentMonthly).toBe(150)
    expect(healthy.commitments.installmentRatio).toBe(0.15)
    expect(healthy.commitments.installmentStatus).toBe("SAUDAVEL")
    expect(healthy.insights.map((insight) => insight.code)).not.toContain(
      "INSTALLMENT_RATIO_WARNING",
    )
    expect(healthy.insights.map((insight) => insight.code)).not.toContain(
      "HIGH_INSTALLMENT_RATIO",
    )

    const attention = report({
      entries: [
        entry({
          seriesId: "salary",
          kind: "INCOME_RECURRING",
          amountCents: 100000,
        }),
        entry({
          seriesId: "sofa",
          kind: "INSTALLMENT",
          amountCents: 360000,
          installmentAmountCents: 30000,
          endPeriod: "2026-12",
        }),
      ],
    })

    expect(attention.commitments.installmentRatio).toBe(0.3)
    expect(attention.commitments.installmentStatus).toBe("ATENCAO")
    expect(attention.insights.map((insight) => insight.code)).toContain(
      "INSTALLMENT_RATIO_WARNING",
    )
    expect(
      attention.insights.find(
        (insight) => insight.code === "INSTALLMENT_RATIO_WARNING",
      )?.message,
    ).toBe("As parcelas já consomem 30% da renda.")
    expect(attention.dimensions.find((dimension) => dimension.key === "COMMITMENT")?.score).toBe(
      100,
    )
  })

  it("flags installments above 30% of income as critical", () => {
    const result = report({
      entries: [
        entry({
          seriesId: "salary",
          kind: "INCOME_RECURRING",
          amountCents: 100000,
        }),
        entry({
          seriesId: "car",
          kind: "INSTALLMENT",
          amountCents: 372000,
          installmentAmountCents: 31000,
          endPeriod: "2026-12",
        }),
      ],
    })

    expect(result.commitments.installmentRatio).toBe(0.31)
    expect(result.commitments.installmentStatus).toBe("CRITICO")
    expect(result.insights.map((insight) => insight.code)).toContain(
      "HIGH_INSTALLMENT_RATIO",
    )
    expect(
      result.insights.find((insight) => insight.code === "HIGH_INSTALLMENT_RATIO"),
    ).toMatchObject({
      severity: "critical",
      message: "As parcelas já consomem 31% da renda.",
    })
  })

  it("warns when the savings rate is below 10%", () => {
    const result = report({
      entries: [
        entry({
          seriesId: "salary",
          kind: "INCOME_RECURRING",
          amountCents: 100000,
        }),
        entry({
          seriesId: "market",
          kind: "VARIABLE",
          amountCents: 95000,
          date: "2026-06-10",
          startPeriod: "2026-06",
          period: "2026-06",
        }),
      ],
    })

    expect(result.summary.savingsRate).toBe(0.05)
    expect(result.insights.map((insight) => insight.code)).toEqual([
      "LOW_SAVINGS_RATE",
    ])
    expect(result.insights[0]?.message).toBe(
      "O saldo do mês está em 5% da receita, abaixo de 10%.",
    )
  })

  it("builds the stable report for a full month", () => {
    const result = report({
      entries: [
        entry({
          seriesId: "salary",
          kind: "INCOME_RECURRING",
          amountCents: 100000,
        }),
        entry({
          seriesId: "rent",
          kind: "FIXED",
          amountCents: 40000,
        }),
        entry({
          seriesId: "netflix",
          kind: "SUBSCRIPTION",
          amountCents: 10000,
        }),
        entry({
          seriesId: "sofa",
          kind: "INSTALLMENT",
          amountCents: 120000,
          installmentAmountCents: 10000,
          date: "2026-01-08",
          endPeriod: "2026-06",
        }),
        entry({
          seriesId: "market",
          kind: "VARIABLE",
          amountCents: 28000,
          date: "2026-06-10",
          startPeriod: "2026-06",
          period: "2026-06",
          categoryId: "cat-mercado",
        }),
      ],
      budgets: [
        { categoryId: "cat-lazer", name: "Lazer", limitCents: 10000 },
        { categoryId: "cat-mercado", name: "Mercado", limitCents: 20000 },
      ],
      goals: [
        {
          id: "goal-carro",
          name: "Carro",
          targetCents: 100000,
          currentCents: 0,
          startedAt: "2026-01-01",
          deadline: "2026-12-31",
        },
        {
          id: "goal-reserva",
          name: "Reserva",
          targetCents: 100000,
          currentCents: 100000,
          startedAt: "2026-01-01",
          deadline: "2026-12-31",
        },
      ],
    })

    const expected = {
      meta: {
        version: "1.1",
        generatedAt: GENERATED_AT,
        currency: "BRL",
        timezone: "America/Sao_Paulo",
        missingData: [],
      },
      period: {
        start: "2026-06-01",
        end: "2026-06-30",
        referenceDate: "2026-06-15",
        daysElapsed: 15,
        daysTotal: 30,
      },
      score: { value: 60, status: "ESTAVEL" },
      dimensions: [
        {
          key: "SAVINGS",
          label: "Saldo do mês",
          score: 60,
          weight: 0.35,
          value: 0.12,
          unit: "PERCENT",
          status: "ESTAVEL",
        },
        {
          key: "COMMITMENT",
          label: "Comprometimento",
          score: 75,
          weight: 0.25,
          value: 0.6,
          unit: "PERCENT",
          status: "ESTAVEL",
        },
        {
          key: "LIMITS",
          label: "Limites",
          score: 50,
          weight: 0.2,
          value: 0.5,
          unit: "PERCENT",
          status: "ATENCAO",
        },
        {
          key: "GOALS",
          label: "Metas",
          score: 50,
          weight: 0.2,
          value: 0.5,
          unit: "PERCENT",
          status: "ATENCAO",
        },
      ],
      summary: {
        income: { total: 1000, recurring: 1000, oneTime: 0 },
        expenses: {
          total: 880,
          byType: {
            FIXED: 400,
            VARIABLE: 280,
            SUBSCRIPTION: 100,
            INSTALLMENT: 100,
          },
        },
        balance: 120,
        savingsRate: 0.12,
      },
      commitments: {
        committedMonthly: 600,
        committedRatio: 0.6,
        installmentMonthly: 100,
        installmentRatio: 0.1,
        installmentStatus: "SAUDAVEL",
        futureInstallments: {
          monthlyAmount: 0,
          remainingTotal: 0,
          lastInstallmentPeriod: null,
        },
      },
      limits: {
        items: [
          {
            categoryId: "cat-lazer",
            name: "Lazer",
            limit: 100,
            spent: 0,
            usageRatio: 0,
            status: "OK",
          },
          {
            categoryId: "cat-mercado",
            name: "Mercado",
            limit: 200,
            spent: 280,
            usageRatio: 1.4,
            status: "EXCEEDED",
          },
        ],
        withinLimitRatio: 0.5,
      },
      goals: {
        items: [
          {
            id: "goal-carro",
            name: "Carro",
            target: 1000,
            current: 0,
            progressRatio: 0,
            expectedRatio: 0.4533,
            deadline: "2026-12-31",
            requiredMonthly: 142.86,
            status: "ATRASADA",
          },
          {
            id: "goal-reserva",
            name: "Reserva",
            target: 1000,
            current: 1000,
            progressRatio: 1,
            expectedRatio: 0.4533,
            deadline: "2026-12-31",
            requiredMonthly: 0,
            status: "CONCLUIDA",
          },
        ],
      },
      insights: [
        {
          code: "LIMIT_EXCEEDED",
          severity: "critical",
          message: `O limite de Mercado foi ultrapassado: ${formatBrlFromCents(28000)} de ${formatBrlFromCents(20000)}.`,
          refs: ["cat-mercado"],
        },
        {
          code: "GOAL_BEHIND",
          severity: "warning",
          message: "A meta Carro está atrasada em relação ao prazo.",
          refs: ["goal-carro"],
        },
        {
          code: "HIGH_COMMITMENT",
          severity: "warning",
          message:
            "Contas fixas, assinaturas e parcelas consomem 60% da receita recorrente.",
          refs: [],
        },
      ],
    } satisfies FinancialHealthReport

    expect(result).toEqual(expected)
  })
})
