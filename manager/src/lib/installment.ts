export function toMonthStartDate(value: string): string {
  const match = /^(\d{4})-(\d{2})/.exec(value)
  if (!match) return value
  return `${match[1]}-${match[2]}-01`
}

export function countInclusiveMonths(startsAt: string, endsAt: string): number {
  const [startYear, startMonth] = startsAt.split("-").map(Number)
  const [endYear, endMonth] = endsAt.split("-").map(Number)

  if (
    !startYear ||
    !startMonth ||
    !endYear ||
    !endMonth ||
    Number.isNaN(startYear) ||
    Number.isNaN(startMonth) ||
    Number.isNaN(endYear) ||
    Number.isNaN(endMonth)
  ) {
    return 0
  }

  const months = (endYear - startYear) * 12 + (endMonth - startMonth) + 1
  return months < 1 ? 0 : months
}

export function calculateInstallmentAmount(
  totalAmount: number,
  startsAt: string,
  endsAt: string,
): number | null {
  const months = countInclusiveMonths(startsAt, endsAt)
  if (months < 1 || totalAmount <= 0) return null
  return Math.round((totalAmount / months) * 100) / 100
}

export function isInstallmentActiveInMonth(
  startsAt: string,
  endsAt: string,
  year: number,
  month: number,
): boolean {
  const [startYear, startMonth] = startsAt.split("-").map(Number)
  const [endYear, endMonth] = endsAt.split("-").map(Number)

  if (
    !startYear ||
    !startMonth ||
    !endYear ||
    !endMonth ||
    Number.isNaN(startYear) ||
    Number.isNaN(startMonth) ||
    Number.isNaN(endYear) ||
    Number.isNaN(endMonth)
  ) {
    return false
  }

  const periodIndex = year * 12 + (month - 1)
  const startIndex = startYear * 12 + (startMonth - 1)
  const endIndex = endYear * 12 + (endMonth - 1)

  return periodIndex >= startIndex && periodIndex <= endIndex
}

export function expenseContributionForMonth(
  expense: {
    type: string
    value: number
    installmentStartsAt: string | null
    installmentEndsAt: string | null
    installmentAmount: number | null
  },
  year: number,
  month: number,
): number {
  if (expense.type !== "parcelado") {
    return expense.value
  }

  if (
    !expense.installmentStartsAt ||
    !expense.installmentEndsAt ||
    expense.installmentAmount == null
  ) {
    return 0
  }

  if (
    !isInstallmentActiveInMonth(
      expense.installmentStartsAt,
      expense.installmentEndsAt,
      year,
      month,
    )
  ) {
    return 0
  }

  return expense.installmentAmount
}
