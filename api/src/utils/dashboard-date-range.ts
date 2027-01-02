import { BadRequestException } from "@nestjs/common"
import { parseCalendarDate } from "@/utils/query-filters"
import {
  calendarDateInSaoPaulo,
  endOfDaySaoPaulo,
  getCurrentMonthDateRange,
  startOfDaySaoPaulo,
  type CalendarDate,
  type MonthDateRange,
} from "@/utils/timezone-date"

export type DashboardDateRange = MonthDateRange & {
  from: CalendarDate
  through: CalendarDate
}

function calendarFromIso(value: string): CalendarDate {
  const parsed = parseCalendarDate(value)
  if (!parsed) {
    throw new BadRequestException("Data inválida")
  }
  return parsed
}

function isAfter(left: CalendarDate, right: CalendarDate) {
  if (left.year !== right.year) return left.year > right.year
  if (left.month !== right.month) return left.month > right.month
  return left.day > right.day
}

const MAX_RANGE_DAYS = 366

function calendarDayNumber(date: CalendarDate) {
  return Date.UTC(date.year, date.month - 1, date.day) / 86_400_000
}

function rangeFromBounds(
  from: CalendarDate,
  through: CalendarDate,
): DashboardDateRange {
  if (isAfter(from, through)) {
    throw new BadRequestException(
      "A data inicial deve ser anterior ou igual à data final",
    )
  }

  const spanDays = calendarDayNumber(through) - calendarDayNumber(from) + 1
  if (spanDays > MAX_RANGE_DAYS) {
    throw new BadRequestException(
      "O intervalo não pode ser maior que 366 dias",
    )
  }

  return {
    year: through.year,
    month: through.month,
    from,
    through,
    periodStart: startOfDaySaoPaulo(from.year, from.month, from.day),
    periodEnd: endOfDaySaoPaulo(through.year, through.month, through.day),
  }
}

/** Sem datas, usa o mês corrente em America/Sao_Paulo. */
export function resolveDashboardDateRange(
  dateFrom?: string,
  dateTo?: string,
  now = new Date(),
): DashboardDateRange {
  if (!dateFrom && !dateTo) {
    const current = getCurrentMonthDateRange(now)
    return {
      ...current,
      from: calendarDateInSaoPaulo(current.periodStart),
      through: calendarDateInSaoPaulo(current.periodEnd),
    }
  }

  const current = getCurrentMonthDateRange(now)
  const from = dateFrom
    ? calendarFromIso(dateFrom)
    : calendarDateInSaoPaulo(current.periodStart)
  const through = dateTo ? calendarFromIso(dateTo) : calendarDateInSaoPaulo(now)

  return rangeFromBounds(from, through)
}

export function previousEquivalentRange(
  range: DashboardDateRange,
): DashboardDateRange {
  const duration = range.periodEnd.getTime() - range.periodStart.getTime()
  const previousEnd = new Date(range.periodStart.getTime() - 1)
  const previousStart = new Date(previousEnd.getTime() - duration)

  return {
    year: calendarDateInSaoPaulo(previousEnd).year,
    month: calendarDateInSaoPaulo(previousEnd).month,
    from: calendarDateInSaoPaulo(previousStart),
    through: calendarDateInSaoPaulo(previousEnd),
    periodStart: previousStart,
    periodEnd: previousEnd,
  }
}
