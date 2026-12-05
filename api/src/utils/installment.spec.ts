import { describe, expect, it } from "vitest"
import {
  calculateInstallmentAmount,
  countInclusiveMonths,
  isInstallmentActiveInMonth,
} from "./installment"

describe("installment utils", () => {
  it("counts inclusive calendar months", () => {
    expect(
      countInclusiveMonths(
        new Date("2026-01-15T12:00:00.000Z"),
        new Date("2026-03-15T12:00:00.000Z"),
      ),
    ).toBe(3)

    expect(
      countInclusiveMonths(
        new Date("2026-01-15T12:00:00.000Z"),
        new Date("2026-01-20T12:00:00.000Z"),
      ),
    ).toBe(1)
  })

  it("calculates monthly installment rounded to 2 decimals", () => {
    expect(
      calculateInstallmentAmount(
        1000,
        new Date("2026-01-15T12:00:00.000Z"),
        new Date("2026-03-15T12:00:00.000Z"),
      ),
    ).toBe(333.33)
  })

  it("rejects end before start", () => {
    expect(() =>
      countInclusiveMonths(
        new Date("2026-03-15T12:00:00.000Z"),
        new Date("2026-01-15T12:00:00.000Z"),
      ),
    ).toThrow()
  })

  it("detects active months inside the range", () => {
    const startsAt = new Date("2026-01-15T12:00:00.000Z")
    const endsAt = new Date("2026-03-15T12:00:00.000Z")

    expect(isInstallmentActiveInMonth(startsAt, endsAt, 2026, 1)).toBe(true)
    expect(isInstallmentActiveInMonth(startsAt, endsAt, 2026, 2)).toBe(true)
    expect(isInstallmentActiveInMonth(startsAt, endsAt, 2026, 3)).toBe(true)
    expect(isInstallmentActiveInMonth(startsAt, endsAt, 2025, 12)).toBe(false)
    expect(isInstallmentActiveInMonth(startsAt, endsAt, 2026, 4)).toBe(false)
  })
})
