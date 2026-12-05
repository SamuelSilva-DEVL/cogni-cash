import { calendarDateInSaoPaulo } from "@/utils/timezone-date"

export function countInclusiveMonths(startsAt: Date, endsAt: Date): number {
  const start = calendarDateInSaoPaulo(startsAt)
  const end = calendarDateInSaoPaulo(endsAt)

  const months =
    (end.year - start.year) * 12 + (end.month - start.month) + 1

  if (months < 1) {
    throw new Error("Data final deve ser igual ou posterior à data inicial")
  }

  return months
}

export function calculateInstallmentAmount(
  totalAmount: number,
  startsAt: Date,
  endsAt: Date,
): number {
  const months = countInclusiveMonths(startsAt, endsAt)
  return Math.round((totalAmount / months) * 100) / 100
}

export function isInstallmentActiveInMonth(
  startsAt: Date,
  endsAt: Date,
  year: number,
  month: number,
): boolean {
  const start = calendarDateInSaoPaulo(startsAt)
  const end = calendarDateInSaoPaulo(endsAt)

  const periodIndex = year * 12 + (month - 1)
  const startIndex = start.year * 12 + (start.month - 1)
  const endIndex = end.year * 12 + (end.month - 1)

  return periodIndex >= startIndex && periodIndex <= endIndex
}
