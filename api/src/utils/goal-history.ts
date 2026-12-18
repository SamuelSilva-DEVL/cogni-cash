import { calendarDateInSaoPaulo } from "@/utils/timezone-date"

const MONTH_LABELS = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
]

export type GoalHistoryPoint = {
  date: string
  year: number
  month: string
  amount: number
  value: number
}

type ContributionInput = {
  amount: { toString(): string } | number | string
  date: Date | string
}

type OpeningBalance = {
  amount: { toString(): string } | number | string
  date: Date | string
}

function toCents(value: { toString(): string } | number | string) {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return 0
  return Math.round(amount * 100)
}

function fromCents(cents: number) {
  return cents / 100
}

export function buildMonthlyGoalHistory(
  contributions: ContributionInput[],
  openingBalance?: OpeningBalance,
): GoalHistoryPoint[] {
  const source =
    contributions.length > 0
      ? contributions
      : openingBalance && toCents(openingBalance.amount) > 0
        ? [openingBalance]
        : []

  const buckets = new Map<string, { year: number; month: number; cents: number }>()

  for (const contribution of source) {
    const calendar = calendarDateInSaoPaulo(new Date(contribution.date))
    const key = `${calendar.year}-${String(calendar.month).padStart(2, "0")}`
    const cents = toCents(contribution.amount)
    const current = buckets.get(key)

    if (current) {
      current.cents += cents
    } else {
      buckets.set(key, {
        year: calendar.year,
        month: calendar.month,
        cents,
      })
    }
  }

  const ordered = [...buckets.values()].sort((left, right) => {
    if (left.year !== right.year) return left.year - right.year
    return left.month - right.month
  })

  let cumulativeCents = 0

  return ordered.map((bucket) => {
    cumulativeCents += bucket.cents

    return {
      date: `${bucket.year}-${String(bucket.month).padStart(2, "0")}-01`,
      year: bucket.year,
      month: MONTH_LABELS[bucket.month - 1],
      amount: fromCents(bucket.cents),
      value: fromCents(cumulativeCents),
    }
  })
}
