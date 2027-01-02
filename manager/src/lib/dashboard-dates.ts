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

function monthKey(iso?: string) {
  return iso?.slice(0, 7)
}

export function dashboardHealthPeriod(
  dates: DashboardDateFilter,
): string | undefined {
  if (!dates.dateFrom && !dates.dateTo) return undefined

  const fromMonth = monthKey(dates.dateFrom ?? dates.dateTo)
  const toMonth = monthKey(dates.dateTo ?? dates.dateFrom)
  if (fromMonth && fromMonth === toMonth) return fromMonth
  return undefined
}

export function dashboardHealthSpansMonths(dates: DashboardDateFilter) {
  if (!dates.dateFrom && !dates.dateTo) return false

  const fromMonth = monthKey(dates.dateFrom ?? dates.dateTo)
  const toMonth = monthKey(dates.dateTo ?? dates.dateFrom)
  return Boolean(fromMonth && toMonth && fromMonth !== toMonth)
}

export const MAX_DASHBOARD_RANGE_DAYS = 366

export function dashboardRangeExceedsLimit(range: DateRange) {
  const start = Date.UTC(
    range.start.getFullYear(),
    range.start.getMonth(),
    range.start.getDate(),
  )
  const end = Date.UTC(
    range.end.getFullYear(),
    range.end.getMonth(),
    range.end.getDate(),
  )
  const spanDays = Math.round((end - start) / 86_400_000) + 1
  return spanDays > MAX_DASHBOARD_RANGE_DAYS
}
