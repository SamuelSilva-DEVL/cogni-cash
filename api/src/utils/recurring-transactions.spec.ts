import { describe, expect, test } from "vitest"
import { startOfDaySaoPaulo } from "@/utils/timezone-date"
import {
  planRecurringOccurrences,
  type SeriesTransaction,
} from "./recurring-transactions"

function transaction(
  overrides: Partial<SeriesTransaction> &
    Pick<SeriesTransaction, "seriesId" | "type" | "periodYear" | "periodMonth">,
): SeriesTransaction {
  return {
    description: "Item",
    amount: 100,
    date: startOfDaySaoPaulo(overrides.periodYear, overrides.periodMonth, 10),
    expenseKind: null,
    recurrence: null,
    source: null,
    installmentStartsAt: null,
    installmentEndsAt: null,
    installmentAmount: null,
    accountId: "account",
    categoryId: "category",
    createdBy: "user",
    ...overrides,
  }
}

const march2026 = new Date("2026-03-15T15:00:00.000Z")

describe("planRecurringOccurrences", () => {
  test("copies fixed expenses through the current month and does not repeat them", () => {
    const rent = transaction({
      seriesId: "rent",
      type: "EXPENSE",
      expenseKind: "FIXED",
      amount: 1500,
      periodYear: 2026,
      periodMonth: 1,
      date: startOfDaySaoPaulo(2026, 1, 31),
    })

    const first = planRecurringOccurrences([rent], 2026, 3, march2026)

    expect(first).toHaveLength(2)
    expect(first.map((item) => [item.periodYear, item.periodMonth])).toEqual([
      [2026, 2],
      [2026, 3],
    ])
    expect(first[0]).toMatchObject({
      seriesId: "rent",
      amount: 1500,
      expenseKind: "FIXED",
      date: startOfDaySaoPaulo(2026, 2, 28),
    })
    expect(first[1].date).toEqual(startOfDaySaoPaulo(2026, 3, 31))

    const second = planRecurringOccurrences(
      [rent, ...first],
      2026,
      3,
      march2026,
    )
    expect(second).toEqual([])
  })

  test("keeps variable expenses and one-time income in their month", () => {
    const planned = planRecurringOccurrences(
      [
        transaction({
          seriesId: "market",
          type: "EXPENSE",
          expenseKind: "VARIABLE",
          periodYear: 2026,
          periodMonth: 1,
        }),
        transaction({
          seriesId: "bonus",
          type: "INCOME",
          recurrence: "ONCE",
          periodYear: 2026,
          periodMonth: 1,
        }),
      ],
      2026,
      3,
      march2026,
    )

    expect(planned).toEqual([])
  })

  test("copies monthly income and subscriptions", () => {
    const planned = planRecurringOccurrences(
      [
        transaction({
          seriesId: "salary",
          type: "INCOME",
          recurrence: "MONTHLY",
          amount: 5000,
          source: "Trabalho",
          periodYear: 2026,
          periodMonth: 2,
        }),
        transaction({
          seriesId: "netflix",
          type: "SUBSCRIPTION",
          amount: 55.9,
          periodYear: 2026,
          periodMonth: 2,
        }),
      ],
      2026,
      3,
      march2026,
    )

    expect(planned).toEqual([
      expect.objectContaining({
        seriesId: "salary",
        type: "INCOME",
        recurrence: "MONTHLY",
        amount: 5000,
        source: "Trabalho",
        periodMonth: 3,
      }),
      expect.objectContaining({
        seriesId: "netflix",
        type: "SUBSCRIPTION",
        amount: 55.9,
        periodMonth: 3,
      }),
    ])
  })

  test("copies an installment only inside its window, using the parcel amount", () => {
    const planned = planRecurringOccurrences(
      [
        transaction({
          seriesId: "notebook",
          type: "EXPENSE",
          expenseKind: "INSTALLMENT",
          amount: 1000,
          installmentAmount: 333.33,
          installmentStartsAt: new Date("2026-01-15T12:00:00.000Z"),
          installmentEndsAt: new Date("2026-03-15T12:00:00.000Z"),
          periodYear: 2026,
          periodMonth: 1,
        }),
      ],
      2026,
      12,
      new Date("2026-12-15T15:00:00.000Z"),
    )

    expect(planned.map((item) => item.periodMonth)).toEqual([2, 3])
    expect(planned.every((item) => item.amount === 333.33)).toBe(true)
    expect(planned.every((item) => item.installmentAmount === 333.33)).toBe(true)
  })

  test("stops a series when the latest month no longer repeats", () => {
    const planned = planRecurringOccurrences(
      [
        transaction({
          seriesId: "rent",
          type: "EXPENSE",
          expenseKind: "FIXED",
          periodYear: 2026,
          periodMonth: 1,
        }),
        transaction({
          seriesId: "rent",
          type: "EXPENSE",
          expenseKind: "VARIABLE",
          periodYear: 2026,
          periodMonth: 2,
        }),
      ],
      2026,
      4,
      new Date("2026-04-15T15:00:00.000Z"),
    )

    expect(planned).toEqual([])
  })

  test("does not create occurrences after the current month", () => {
    const planned = planRecurringOccurrences(
      [
        transaction({
          seriesId: "rent",
          type: "EXPENSE",
          expenseKind: "FIXED",
          periodYear: 2026,
          periodMonth: 1,
        }),
      ],
      2026,
      6,
      new Date("2026-02-15T15:00:00.000Z"),
    )

    expect(planned.map((item) => item.periodMonth)).toEqual([2])
  })

  test("uses the edited amount from the latest month already recorded", () => {
    const planned = planRecurringOccurrences(
      [
        transaction({
          seriesId: "rent",
          type: "EXPENSE",
          expenseKind: "FIXED",
          amount: 1500,
          periodYear: 2026,
          periodMonth: 1,
        }),
        transaction({
          seriesId: "rent",
          type: "EXPENSE",
          expenseKind: "FIXED",
          amount: 1600,
          description: "Aluguel reajustado",
          periodYear: 2026,
          periodMonth: 2,
        }),
      ],
      2026,
      3,
      march2026,
    )

    expect(planned).toEqual([
      expect.objectContaining({
        amount: 1600,
        description: "Aluguel reajustado",
        periodMonth: 3,
      }),
    ])
  })
})
