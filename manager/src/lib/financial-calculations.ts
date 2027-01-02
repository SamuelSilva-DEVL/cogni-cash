import { Expense, Receipt, CategoryExpense } from "@/src/types"
import { expenseContributionForMonth, isCalendarMonth } from "@/src/lib/installment"
import { calculatePercentage } from "@/src/lib/utils"

function currentYearMonth(now = new Date()) {
  return { year: now.getFullYear(), month: now.getMonth() + 1 }
}

function categoryContribution(expense: Expense) {
  if (expense.type === "parcelado") return expense.installmentAmount ?? 0
  return expense.value
}

export function getCategoryExpenses(expenses: Expense[]): CategoryExpense[] {
  const categoryTotals = expenses.reduce(
    (acc, expense) => {
      const contribution = categoryContribution(expense)
      if (contribution <= 0) return acc
      acc[expense.category] = (acc[expense.category] || 0) + contribution
      return acc
    },
    {} as Record<string, number>,
  )

  const total = Object.values(categoryTotals).reduce((sum, value) => sum + value, 0)

  return Object.entries(categoryTotals).map(([category, value]) => ({
    category,
    value,
    percentage: calculatePercentage(value, total),
  }))
}

export function getTotalExpenses(expenses: Expense[]) {
  const { year, month } = currentYearMonth()

  const fixed = expenses
    .filter((e) => e.type === "fixo" || e.type === "parcelado")
    .reduce((sum, e) => sum + expenseContributionForMonth(e, year, month), 0)
  const variable = expenses
    .filter((e) => e.type === "variavel")
    .reduce((sum, e) => sum + expenseContributionForMonth(e, year, month), 0)
  return { fixed, variable, total: fixed + variable }
}

export function getTotalReceipts(receipts: Receipt[]) {
  const { year, month } = currentYearMonth()
  return receipts.reduce((sum, receipt) => {
    if (!isCalendarMonth(receipt.date, year, month)) return sum
    return sum + receipt.value
  }, 0)
}
