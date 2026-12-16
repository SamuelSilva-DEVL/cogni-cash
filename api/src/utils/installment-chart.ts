import { isInstallmentActiveInMonth } from "@/utils/installment"

export const INSTALLMENT_CHART_MONTHS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
] as const

export type InstallmentChartSource = {
  seriesId: string
  description: string
  installmentStartsAt: Date
  installmentEndsAt: Date
  installmentAmount: number
  periodYear: number
  periodMonth: number
}

export type InstallmentChartItem = {
  seriesId: string
  description: string
  amount: number
}

export type InstallmentChartMonth = {
  month: number
  periodo: string
  total: number
  count: number
  installments: InstallmentChartItem[]
}

function periodIndex(year: number, month: number) {
  return year * 12 + (month - 1)
}

function roundMoney(value: number) {
  return Math.round(value * 100) / 100
}

function latestAtOrBefore(
  items: InstallmentChartSource[],
  year: number,
  month: number,
) {
  const target = periodIndex(year, month)
  let best: InstallmentChartSource | null = null
  let bestIndex = -1

  for (const item of items) {
    const current = periodIndex(item.periodYear, item.periodMonth)
    if (current > target || current < bestIndex) continue
    best = item
    bestIndex = current
  }

  return best
}

export function buildInstallmentChart(
  transactions: InstallmentChartSource[],
  year: number,
): InstallmentChartMonth[] {
  const series = new Map<string, InstallmentChartSource[]>()

  for (const transaction of transactions) {
    const items = series.get(transaction.seriesId) ?? []
    items.push(transaction)
    series.set(transaction.seriesId, items)
  }

  return INSTALLMENT_CHART_MONTHS.map((periodo, index) => {
    const month = index + 1
    const installments: InstallmentChartItem[] = []

    for (const items of series.values()) {
      const template = latestAtOrBefore(items, year, month)
      if (!template) continue
      if (
        !isInstallmentActiveInMonth(
          template.installmentStartsAt,
          template.installmentEndsAt,
          year,
          month,
        )
      ) {
        continue
      }

      installments.push({
        seriesId: template.seriesId,
        description: template.description,
        amount: roundMoney(template.installmentAmount),
      })
    }

    installments.sort((a, b) =>
      a.description.localeCompare(b.description, "pt-BR"),
    )

    return {
      month,
      periodo,
      total: roundMoney(
        installments.reduce((sum, item) => sum + item.amount, 0),
      ),
      count: installments.length,
      installments,
    }
  })
}
