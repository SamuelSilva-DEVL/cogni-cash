import { isInstallmentActiveInMonth } from "@/utils/installment"
import {
  calendarDateInSaoPaulo,
  daysInMonth,
  getCurrentYearMonth,
  startOfDaySaoPaulo,
} from "@/utils/timezone-date"

type Money = number | string | { toString(): string }

export type SeriesTransaction = {
  seriesId: string
  description: string
  amount: Money
  date: Date
  type: "EXPENSE" | "INCOME" | "SUBSCRIPTION"
  expenseKind: "FIXED" | "VARIABLE" | "INSTALLMENT" | null
  recurrence: "ONCE" | "MONTHLY" | null
  source: string | null
  installmentStartsAt: Date | null
  installmentEndsAt: Date | null
  installmentAmount: Money | null
  accountId: string
  categoryId: string | null
  createdBy: string
  periodYear: number
  periodMonth: number
}

export type PlannedOccurrence = {
  description: string
  amount: number
  date: Date
  type: SeriesTransaction["type"]
  expenseKind: SeriesTransaction["expenseKind"]
  recurrence: SeriesTransaction["recurrence"]
  source: string | null
  installmentStartsAt: Date | null
  installmentEndsAt: Date | null
  installmentAmount: number | null
  accountId: string
  categoryId: string | null
  createdBy: string
  seriesId: string
  periodYear: number
  periodMonth: number
}

function money(value: Money | null): number | null {
  if (value == null) return null
  const parsed = Number(value.toString())
  return Number.isFinite(parsed) ? parsed : null
}

function periodIndex(year: number, month: number) {
  return year * 12 + (month - 1)
}

function repeats(transaction: SeriesTransaction) {
  if (transaction.type === "SUBSCRIPTION") return true
  if (transaction.type === "INCOME") return transaction.recurrence === "MONTHLY"
  if (transaction.type === "EXPENSE" && transaction.expenseKind === "FIXED") {
    return true
  }
  if (transaction.type === "EXPENSE" && transaction.expenseKind === "INSTALLMENT") {
    return true
  }
  return false
}

function activeInMonth(transaction: SeriesTransaction, year: number, month: number) {
  if (!repeats(transaction)) return false

  if (transaction.expenseKind === "INSTALLMENT") {
    if (
      !transaction.installmentStartsAt ||
      !transaction.installmentEndsAt ||
      money(transaction.installmentAmount) == null
    ) {
      return false
    }

    return isInstallmentActiveInMonth(
      transaction.installmentStartsAt,
      transaction.installmentEndsAt,
      year,
      month,
    )
  }

  return true
}

function latestBefore(items: SeriesTransaction[], index: number) {
  let best: SeriesTransaction | null = null
  let bestIndex = -1

  for (const item of items) {
    const current = periodIndex(item.periodYear, item.periodMonth)
    if (current >= index || current < bestIndex) continue
    best = item
    bestIndex = current
  }

  return best
}

function anchorDay(items: SeriesTransaction[]) {
  const first = items.reduce((best, item) => {
    const current = periodIndex(item.periodYear, item.periodMonth)
    const bestIndex = periodIndex(best.periodYear, best.periodMonth)
    return current < bestIndex ? item : best
  })

  return calendarDateInSaoPaulo(first.date).day
}

function occurrenceDate(day: number, year: number, month: number) {
  const clamped = Math.min(day, daysInMonth(year, month))
  return startOfDaySaoPaulo(year, month, clamped)
}

function planSeries(
  items: SeriesTransaction[],
  untilIndex: number,
): PlannedOccurrence[] {
  const timeline = [...items]
  const occupied = new Set(
    items.map((item) => periodIndex(item.periodYear, item.periodMonth)),
  )
  const day = anchorDay(items)
  const firstIndex = Math.min(...occupied)
  const planned: PlannedOccurrence[] = []

  for (let index = firstIndex + 1; index <= untilIndex; index++) {
    if (occupied.has(index)) continue

    const year = Math.floor(index / 12)
    const month = (index % 12) + 1
    const template = latestBefore(timeline, index)
    if (!template || !activeInMonth(template, year, month)) continue

    const parcel =
      template.expenseKind === "INSTALLMENT"
        ? money(template.installmentAmount)
        : null
    const amount =
      template.expenseKind === "INSTALLMENT"
        ? parcel
        : money(template.amount)

    if (amount == null) continue

    const occurrence: SeriesTransaction = {
      seriesId: template.seriesId,
      description: template.description,
      amount,
      date: occurrenceDate(day, year, month),
      type: template.type,
      expenseKind: template.expenseKind,
      recurrence: template.recurrence,
      source: template.source,
      installmentStartsAt: template.installmentStartsAt,
      installmentEndsAt: template.installmentEndsAt,
      installmentAmount: parcel,
      accountId: template.accountId,
      categoryId: template.categoryId,
      createdBy: template.createdBy,
      periodYear: year,
      periodMonth: month,
    }

    timeline.push(occurrence)
    occupied.add(index)
    planned.push({
      description: occurrence.description,
      amount,
      date: occurrence.date,
      type: occurrence.type,
      expenseKind: occurrence.expenseKind,
      recurrence: occurrence.recurrence,
      source: occurrence.source,
      installmentStartsAt: occurrence.installmentStartsAt,
      installmentEndsAt: occurrence.installmentEndsAt,
      installmentAmount: parcel,
      accountId: occurrence.accountId,
      categoryId: occurrence.categoryId,
      createdBy: occurrence.createdBy,
      seriesId: occurrence.seriesId,
      periodYear: year,
      periodMonth: month,
    })
  }

  return planned
}

export function planRecurringOccurrences(
  transactions: SeriesTransaction[],
  untilYear: number,
  untilMonth: number,
  now = new Date(),
): PlannedOccurrence[] {
  const current = getCurrentYearMonth(now)
  const untilIndex = Math.min(
    periodIndex(untilYear, untilMonth),
    periodIndex(current.year, current.month),
  )

  const series = new Map<string, SeriesTransaction[]>()
  for (const transaction of transactions) {
    const items = series.get(transaction.seriesId) ?? []
    items.push(transaction)
    series.set(transaction.seriesId, items)
  }

  return [...series.values()].flatMap((items) => planSeries(items, untilIndex))
}
