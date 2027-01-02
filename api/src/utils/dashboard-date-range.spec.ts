import { resolveDashboardDateRange, previousEquivalentRange } from "./dashboard-date-range"
import { getCurrentMonthDateRange } from "./timezone-date"

describe("dashboard date range", () => {
  test("without dates uses the current month in Sao Paulo", () => {
    const now = new Date("2026-12-09T15:00:00.000Z")
    const range = resolveDashboardDateRange(undefined, undefined, now)
    const current = getCurrentMonthDateRange(now)

    expect(range.periodStart.toISOString()).toBe(current.periodStart.toISOString())
    expect(range.periodEnd.toISOString()).toBe(current.periodEnd.toISOString())
  })

  test("with dates uses the informed interval", () => {
    const range = resolveDashboardDateRange("2026-11-10", "2026-11-20")

    expect(range.from).toEqual({ year: 2026, month: 11, day: 10 })
    expect(range.through).toEqual({ year: 2026, month: 11, day: 20 })
    expect(range.periodStart.toISOString()).toBe("2026-11-10T03:00:00.000Z")
    expect(range.periodEnd.toISOString()).toBe("2026-11-21T02:59:59.999Z")
  })

  test("rejects ranges longer than 366 days", () => {
    expect(() => resolveDashboardDateRange("2025-01-01", "2026-01-02")).toThrow(
      "O intervalo não pode ser maior que 366 dias",
    )
  })

  test("accepts a 366-day range", () => {
    const range = resolveDashboardDateRange("2024-01-01", "2024-12-31")

    expect(range.from).toEqual({ year: 2024, month: 1, day: 1 })
    expect(range.through).toEqual({ year: 2024, month: 12, day: 31 })
  })

  test("previous equivalent range keeps the same duration", () => {
    const range = resolveDashboardDateRange("2026-11-10", "2026-11-20")
    const previous = previousEquivalentRange(range)

    expect(previous.periodEnd.getTime()).toBe(range.periodStart.getTime() - 1)
    expect(previous.periodEnd.getTime() - previous.periodStart.getTime()).toBe(
      range.periodEnd.getTime() - range.periodStart.getTime(),
    )
  })
})
