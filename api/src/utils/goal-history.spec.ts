import { buildMonthlyGoalHistory } from "./goal-history"

describe("buildMonthlyGoalHistory", () => {
  test("uses the current balance as the first point when there are no contributions", () => {
    const history = buildMonthlyGoalHistory([], {
      amount: 1500,
      date: new Date("2026-01-15T15:00:00.000Z"),
    })

    expect(history).toEqual([
      { date: "2026-01-01", year: 2026, month: "Jan", amount: 1500, value: 1500 },
    ])
  })

  test("returns an empty history when the goal has no balance and no contributions", () => {
    expect(
      buildMonthlyGoalHistory([], {
        amount: 0,
        date: new Date("2026-01-15T15:00:00.000Z"),
      }),
    ).toEqual([])
  })

  test("sums contributions in the same month and carries the total forward", () => {
    const history = buildMonthlyGoalHistory([
      { amount: 1000, date: new Date("2026-01-15T15:00:00.000Z") },
      { amount: 200, date: new Date("2026-01-20T15:00:00.000Z") },
      { amount: 300, date: new Date("2026-03-10T15:00:00.000Z") },
    ])

    expect(history).toEqual([
      { date: "2026-01-01", year: 2026, month: "Jan", amount: 1200, value: 1200 },
      { date: "2026-03-01", year: 2026, month: "Mar", amount: 300, value: 1500 },
    ])
  })

  test("buckets a timestamp by the Sao Paulo calendar month", () => {
    const history = buildMonthlyGoalHistory([
      { amount: 50, date: new Date("2026-02-01T02:30:00.000Z") },
    ])

    expect(history).toEqual([
      { date: "2026-01-01", year: 2026, month: "Jan", amount: 50, value: 50 },
    ])
  })

  test("keeps the running total when the series crosses into the next year", () => {
    const history = buildMonthlyGoalHistory([
      { amount: 100, date: new Date("2025-12-10T15:00:00.000Z") },
      { amount: 40, date: new Date("2026-01-10T15:00:00.000Z") },
    ])

    expect(history).toEqual([
      { date: "2025-12-01", year: 2025, month: "Dez", amount: 100, value: 100 },
      { date: "2026-01-01", year: 2026, month: "Jan", amount: 40, value: 140 },
    ])
  })

  test("ignores the opening balance once real contributions exist", () => {
    const history = buildMonthlyGoalHistory(
      [{ amount: 80, date: new Date("2026-05-02T15:00:00.000Z") }],
      { amount: 1000, date: new Date("2026-01-15T15:00:00.000Z") },
    )

    expect(history).toEqual([
      { date: "2026-05-01", year: 2026, month: "Mai", amount: 80, value: 80 },
    ])
  })
})
