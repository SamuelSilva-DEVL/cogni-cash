import { useMemo } from "react"
import { useGoals } from "@/src/hooks/use-goals"
import { useExpenses, useReceipts } from "@/src/hooks/use-transactions"
import {
  getCategoryExpenses,
  getFinancialHealth,
  getTotalExpenses,
  getTotalReceipts,
} from "@/src/lib/financial-calculations"

export const CATEGORY_EXPENSES_PAGE_SIZE = 100

export function currentMonthDateRange(now = new Date()) {
  const year = now.getFullYear()
  const month = now.getMonth()
  const lastDay = new Date(year, month + 1, 0).getDate()
  const pad = (value: number) => String(value).padStart(2, "0")

  return {
    dateFrom: `${year}-${pad(month + 1)}-01`,
    dateTo: `${year}-${pad(month + 1)}-${pad(lastDay)}`,
  }
}

export function useFinancialSummary() {
  const goalsQuery = useGoals()
  const expensesQuery = useExpenses(1, CATEGORY_EXPENSES_PAGE_SIZE, currentMonthDateRange())
  const receiptsQuery = useReceipts()

  const summary = useMemo(() => {
    const goalsData = goalsQuery.data ?? []
    const expensesData = expensesQuery.data?.expenses ?? []
    const receiptsData = receiptsQuery.data?.receipts ?? []

    return {
      goals: goalsData,
      expenses: expensesData,
      receipts: receiptsData,
      categoryExpenses: getCategoryExpenses(expensesData),
      totalExpenses: getTotalExpenses(expensesData),
      totalReceipts: getTotalReceipts(receiptsData),
      financialHealth: getFinancialHealth(goalsData, expensesData, receiptsData),
    }
  }, [goalsQuery.data, expensesQuery.data, receiptsQuery.data])

  const isLoading =
    goalsQuery.isLoading || expensesQuery.isLoading || receiptsQuery.isLoading

  const isError =
    goalsQuery.isError || expensesQuery.isError || receiptsQuery.isError

  const refetch = () =>
    Promise.all([
      goalsQuery.refetch(),
      expensesQuery.refetch(),
      receiptsQuery.refetch(),
    ])

  return {
    ...summary,
    isLoading,
    isError,
    refetch,
    queries: {
      goals: goalsQuery,
      expenses: expensesQuery,
      receipts: receiptsQuery,
    },
  }
}
