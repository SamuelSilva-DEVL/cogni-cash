import { describe, expect, it } from "vitest"
import {
  buildInstallmentChart,
  buildInstallmentChartForMonths,
  listInstallmentChartYears,
  monthsBetween,
  type InstallmentChartSource,
} from "./installment-chart"

function source(
  overrides: Partial<InstallmentChartSource> &
    Pick<InstallmentChartSource, "seriesId" | "periodYear" | "periodMonth">,
): InstallmentChartSource {
  return {
    description: "Notebook",
    installmentStartsAt: new Date("2026-01-15T12:00:00.000Z"),
    installmentEndsAt: new Date("2026-03-15T12:00:00.000Z"),
    installmentAmount: 333.33,
    ...overrides,
  }
}

describe("buildInstallmentChart", () => {
  it("sums active installments per month and lists each one", () => {
    const months = buildInstallmentChart(
      [
        source({ seriesId: "notebook", periodYear: 2026, periodMonth: 1 }),
        source({
          seriesId: "fridge",
          description: "Geladeira",
          installmentStartsAt: new Date("2026-02-10T12:00:00.000Z"),
          installmentEndsAt: new Date("2026-02-10T12:00:00.000Z"),
          installmentAmount: 200,
          periodYear: 2026,
          periodMonth: 2,
        }),
      ],
      2026,
    )

    expect(months).toHaveLength(12)
    expect(months[0]).toMatchObject({
      year: 2026,
      month: 1,
      periodo: "Janeiro",
      total: 333.33,
      count: 1,
      installments: [
        {
          seriesId: "notebook",
          description: "Notebook",
          amount: 333.33,
          currentInstallment: 1,
          installmentCount: 3,
        },
      ],
    })
    expect(months[1]).toMatchObject({
      month: 2,
      periodo: "Fevereiro",
      total: 533.33,
      count: 2,
    })
    expect(months[1].installments).toEqual([
      expect.objectContaining({
        description: "Geladeira",
        currentInstallment: 1,
        installmentCount: 1,
      }),
      expect.objectContaining({
        description: "Notebook",
        currentInstallment: 2,
        installmentCount: 3,
      }),
    ])
    expect(months[2].installments[0]).toMatchObject({
      currentInstallment: 3,
      installmentCount: 3,
    })
    expect(months[3]).toMatchObject({ total: 0, count: 0, installments: [] })
  })

  it("counts one parcel per series even when the month was already materialized", () => {
    const months = buildInstallmentChart(
      [
        source({ seriesId: "notebook", periodYear: 2026, periodMonth: 1 }),
        source({ seriesId: "notebook", periodYear: 2026, periodMonth: 2 }),
        source({ seriesId: "notebook", periodYear: 2026, periodMonth: 3 }),
      ],
      2026,
    )

    expect(months[0].count).toBe(1)
    expect(months[1].count).toBe(1)
    expect(months[1].total).toBe(333.33)
    expect(months[2].count).toBe(1)
  })

  it("uses the latest terms known up to that month", () => {
    const months = buildInstallmentChart(
      [
        source({
          seriesId: "notebook",
          periodYear: 2026,
          periodMonth: 1,
          installmentAmount: 100,
        }),
        source({
          seriesId: "notebook",
          description: "Notebook gamer",
          periodYear: 2026,
          periodMonth: 3,
          installmentAmount: 150,
        }),
      ],
      2026,
    )

    expect(months[0].installments[0]).toMatchObject({
      description: "Notebook",
      amount: 100,
    })
    expect(months[1].installments[0]).toMatchObject({ amount: 100 })
    expect(months[2].installments[0]).toMatchObject({
      description: "Notebook gamer",
      amount: 150,
    })
  })

  it("includes a plan that started in the previous year", () => {
    const months = buildInstallmentChart(
      [
        source({
          seriesId: "sofa",
          description: "Sofá",
          installmentStartsAt: new Date("2025-12-10T12:00:00.000Z"),
          installmentEndsAt: new Date("2026-02-10T12:00:00.000Z"),
          installmentAmount: 80,
          periodYear: 2025,
          periodMonth: 12,
        }),
      ],
      2026,
    )

    expect(months[0].installments[0]).toMatchObject({
      currentInstallment: 2,
      installmentCount: 3,
    })
    expect(months[1].installments[0]).toMatchObject({
      currentInstallment: 3,
      installmentCount: 3,
    })
    expect(months[2]).toMatchObject({ total: 0, count: 0 })
  })
})

describe("monthsBetween", () => {
  it("lists every month touched by the selected days", () => {
    expect(
      monthsBetween(
        { year: 2026, month: 11 },
        { year: 2026, month: 12 },
      ),
    ).toEqual([
      { year: 2026, month: 11 },
      { year: 2026, month: 12 },
    ])
  })
})

describe("buildInstallmentChartForMonths", () => {
  it("keeps the year on each point and includes a parcel active earlier in the month", () => {
    const months = buildInstallmentChartForMonths(
      [
        source({
          seriesId: "notebook",
          periodYear: 2026,
          periodMonth: 11,
          installmentStartsAt: new Date("2026-11-01T12:00:00.000Z"),
          installmentEndsAt: new Date("2026-11-05T12:00:00.000Z"),
        }),
      ],
      [{ year: 2026, month: 11 }],
    )

    expect(months).toEqual([
      expect.objectContaining({
        year: 2026,
        month: 11,
        count: 1,
      }),
    ])
  })

  it("labels months with the year when the range spans years", () => {
    const months = buildInstallmentChartForMonths(
      [],
      [
        { year: 2026, month: 12 },
        { year: 2027, month: 1 },
      ],
    )

    expect(months.map((item) => item.periodo)).toEqual(["Dez/26", "Jan/27"])
    expect(months.map((item) => item.year)).toEqual([2026, 2027])
  })
})

describe("listInstallmentChartYears", () => {
  it("spans the installment range and always includes the current and selected years", () => {
    expect(
      listInstallmentChartYears(
        new Date("2025-12-10T12:00:00.000Z"),
        new Date("2027-02-10T12:00:00.000Z"),
        2026,
        2026,
      ),
    ).toEqual([2025, 2026, 2027])

    expect(listInstallmentChartYears(null, null, 2026, 2026)).toEqual([2026])
    expect(listInstallmentChartYears(null, null, 2026, 2024)).toEqual([
      2024, 2025, 2026,
    ])
  })
})
