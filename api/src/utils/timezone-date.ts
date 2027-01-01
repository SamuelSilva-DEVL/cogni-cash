const TIME_ZONE = "America/Sao_Paulo"

export type CalendarDate = {
  year: number
  month: number
  day: number
}

export type YearMonth = {
  year: number
  month: number
}

export type MonthDateRange = {
  year: number
  month: number
  periodStart: Date
  periodEnd: Date
}

export function calendarDateInSaoPaulo(date: Date): CalendarDate {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  })
  const map = Object.fromEntries(
    formatter.formatToParts(date).map((part) => [part.type, part.value]),
  )

  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
  }
}

/** Midnight of that calendar day in America/Sao_Paulo, as UTC Instant. */
export function startOfDaySaoPaulo(year: number, month: number, day: number) {
  return new Date(Date.UTC(year, month - 1, day, 3, 0, 0, 0))
}

export function endOfDaySaoPaulo(year: number, month: number, day: number) {
  return new Date(startOfDaySaoPaulo(year, month, day + 1).getTime() - 1)
}

export function shiftMonth(year: number, month: number, delta: number): YearMonth {
  const index = year * 12 + (month - 1) + delta
  const normalized = ((index % 12) + 12) % 12

  return {
    year: Math.floor(index / 12),
    month: normalized + 1,
  }
}

export function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/** Full civil month in America/Sao_Paulo (day 1 00:00 → last day 23:59:59.999). */
export function getMonthDateRange(month: number, year: number): MonthDateRange {
  const lastDay = daysInMonth(year, month)

  return {
    year,
    month,
    periodStart: startOfDaySaoPaulo(year, month, 1),
    periodEnd: endOfDaySaoPaulo(year, month, lastDay),
  }
}

export function getCurrentYearMonth(now = new Date()): YearMonth {
  const today = calendarDateInSaoPaulo(now)
  return { year: today.year, month: today.month }
}

export function getPreviousYearMonth(now = new Date()): YearMonth {
  const current = getCurrentYearMonth(now)
  return shiftMonth(current.year, current.month, -1)
}

export function getPreviousMonthDateRange(now = new Date()): MonthDateRange {
  const previous = getPreviousYearMonth(now)
  return getMonthDateRange(previous.month, previous.year)
}

export function getCurrentMonthDateRange(now = new Date()): MonthDateRange {
  const current = getCurrentYearMonth(now)
  return getMonthDateRange(current.month, current.year)
}

export type ChartRange = "DAY" | "WEEK" | "MONTH"

export function addCalendarDays(date: CalendarDate, days: number): CalendarDate {
  const shifted = new Date(Date.UTC(date.year, date.month - 1, date.day + days))

  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  }
}

/** Monday that starts the ISO week containing this civil date. */
export function startOfIsoWeek(date: CalendarDate): CalendarDate {
  const weekday = new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay()
  const daysFromMonday = weekday === 0 ? 6 : weekday - 1

  return addCalendarDays(date, -daysFromMonday)
}

export function formatIsoDate(date: CalendarDate) {
  const month = String(date.month).padStart(2, "0")
  const day = String(date.day).padStart(2, "0")

  return `${date.year}-${month}-${day}`
}

/**
 * Bucket starts for the chart, in America/Sao_Paulo.
 * `start`/`end` feed the series. `from`/`through` limit which days count.
 * A week that touches the month is clipped to day 1 and the last day.
 */
export function getChartBucketBounds(
  range: ChartRange,
  now = new Date(),
  custom?: { from: CalendarDate; through: CalendarDate },
) {
  if (custom) {
    const { from, through } = custom

    if (range === "DAY") {
      return { start: from, end: through, from, through }
    }

    if (range === "WEEK") {
      return {
        start: startOfIsoWeek(from),
        end: startOfIsoWeek(through),
        from,
        through,
      }
    }

    return {
      start: { year: from.year, month: from.month, day: 1 },
      end: { year: through.year, month: through.month, day: 1 },
      from,
      through,
    }
  }

  const today = calendarDateInSaoPaulo(now)

  if (range === "DAY") {
    const start = startOfIsoWeek(today)
    const end = addCalendarDays(start, 6)

    return { start, end, from: start, through: end }
  }

  if (range === "WEEK") {
    const firstOfMonth = { year: today.year, month: today.month, day: 1 }
    const lastOfMonth = {
      year: today.year,
      month: today.month,
      day: daysInMonth(today.year, today.month),
    }

    return {
      start: startOfIsoWeek(firstOfMonth),
      end: startOfIsoWeek(lastOfMonth),
      from: firstOfMonth,
      through: lastOfMonth,
    }
  }

  const start = { year: today.year, month: 1, day: 1 }
  const through = { year: today.year, month: 12, day: 31 }

  return {
    start,
    end: { year: today.year, month: 12, day: 1 },
    from: start,
    through,
  }
}
