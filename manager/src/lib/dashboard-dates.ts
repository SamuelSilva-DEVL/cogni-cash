import type { DateRange } from "@/src/components/ui/date-range-picker"
import type { DashboardDateFilter } from "@/src/api/types"

function pad(value: number) {
  return String(value).padStart(2, "0")
}

export function toIsoDate(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function currentMonthDateRange(now = new Date()) {
  const year = now.getFullYear()
  const month = now.getMonth()
  const lastDay = new Date(year, month + 1, 0).getDate()

  return {
    dateFrom: `${year}-${pad(month + 1)}-01`,
    dateTo: `${year}-${pad(month + 1)}-${pad(lastDay)}`,
  }
}

export function toDashboardDateFilter(
  range: DateRange | null,
): DashboardDateFilter {
  if (!range) return {}

  return {
    dateFrom: toIsoDate(range.start),
    dateTo: toIsoDate(range.end),
  }
}

export function dashboardTransactionDates(
  dates: DashboardDateFilter,
): DashboardDateFilter {
  if (dates.dateFrom || dates.dateTo) return dates
  return currentMonthDateRange()
}

export function dashboardHealthPeriod(
  dates: DashboardDateFilter,
): string | undefined {
  const iso = dates.dateTo || dates.dateFrom
  if (!iso) return undefined
  return iso.slice(0, 7)
}
