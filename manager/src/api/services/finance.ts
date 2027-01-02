import api from "@/src/api"
import {
  CreateGoalInput,
  UpdateGoalInput,
  AddGoalContributionInput,
  CreateTransactionInput,
  GoalResponse,
  GoalsListResponse,
  TransactionQueryFilters,
  TransactionsListResponse,
  CategoriesListResponse,
  BudgetsListResponse,
  CreateBudgetInput,
  UpdateBudgetInput,
  MonthlySummary,
  MetricsChartRange,
  MetricsChartResponse,
  InstallmentChartResponse,
  DashboardDateFilter,
  FinancialHealthReport,
} from "../types"

function dateParams(dates: DashboardDateFilter = {}) {
  return Object.fromEntries(
    Object.entries(dates).filter(([, value]) => value),
  )
}

export async function fetchGoals(page = 1) {
  const { data } = await api.get<GoalsListResponse>("/goals", {
    params: { page },
  })
  return data
}

export async function createGoal(input: CreateGoalInput) {
  const { data } = await api.post("/goals", input)
  return data
}

export async function fetchGoalById(id: string) {
  const { data } = await api.get<GoalResponse>(`/goals/goal/${id}`)
  return data
}

export async function updateGoal(id: string, input: UpdateGoalInput) {
  const { data } = await api.patch(`/goals/goal/${id}`, input)
  return data
}

export async function addGoalContribution(
  id: string,
  input: AddGoalContributionInput,
) {
  const { data } = await api.post(`/goals/goal/${id}/contributions`, input)
  return data
}

export async function deleteGoal(id: string) {
  const { data } = await api.delete(`/goals/goal/${id}`)
  return data
}

export async function fetchTransactions(
  type: "INCOME" | "EXPENSE" | "SUBSCRIPTION",
  page = 1,
  perPage = 10,
  filters: TransactionQueryFilters = {},
) {
  const params = Object.fromEntries(
    Object.entries({ type, page, perPage, ...filters }).filter(
      ([, value]) => value !== undefined && value !== "",
    ),
  )

  const { data } = await api.get<TransactionsListResponse>("/transactions", {
    params,
  })
  return data
}

const TRANSACTION_PAGE_SIZE = 100
const MAX_TRANSACTION_PAGES = 50

export async function fetchAllTransactions(
  type: "INCOME" | "EXPENSE" | "SUBSCRIPTION",
  filters: TransactionQueryFilters = {},
) {
  const transactions: TransactionsListResponse["transactions"] = []
  let page = 1
  let hasNextPage = true

  while (hasNextPage && page <= MAX_TRANSACTION_PAGES) {
    const data = await fetchTransactions(type, page, TRANSACTION_PAGE_SIZE, filters)
    transactions.push(...data.transactions)
    hasNextPage = data.hasNextPage
    page += 1
  }

  return transactions
}

export async function createTransaction(input: CreateTransactionInput) {
  const { data } = await api.post("/transactions", input)
  return data
}

export async function updateTransaction(id: string, input: CreateTransactionInput) {
  const { data } = await api.patch(`/transactions/${id}`, input)
  return data
}

export async function deleteTransaction(id: string) {
  await api.delete(`/transactions/${id}`)
}

export async function fetchCategories() {
  const { data } = await api.get<CategoriesListResponse>("/categories")
  return data
}

export async function fetchBudgets(month: number, year: number) {
  const { data } = await api.get<BudgetsListResponse>("/budgets", {
    params: { month, year },
  })
  return data
}

export async function createBudget(input: CreateBudgetInput) {
  const { data } = await api.post("/budgets", input)
  return data
}

export async function updateBudget(id: string, input: UpdateBudgetInput) {
  const { data } = await api.patch(`/budgets/${id}`, input)
  return data
}

export async function deleteBudget(id: string) {
  await api.delete(`/budgets/${id}`)
}

export async function fetchMonthlySummary(dates: DashboardDateFilter = {}) {
  const { data } = await api.get<MonthlySummary>("/metrics/monthly-summary", {
    params: dateParams(dates),
  })
  return data
}

export async function fetchFinancialHealth(period?: string) {
  const { data } = await api.get<FinancialHealthReport>("/financial-health", {
    params: period ? { period } : undefined,
  })
  return data
}

export async function fetchMetricsChart(
  range: MetricsChartRange,
  dates: DashboardDateFilter = {},
) {
  const { data } = await api.get<MetricsChartResponse>(
    "/transactions/metrics-chart",
    { params: { range, ...dateParams(dates) } },
  )
  return data
}

export async function fetchInstallmentChart(
  year: number,
  dates: DashboardDateFilter = {},
) {
  const hasDates = Boolean(dates.dateFrom || dates.dateTo)
  const { data } = await api.get<InstallmentChartResponse>(
    "/metrics/installments-chart",
    { params: hasDates ? dateParams(dates) : { year, ...dateParams(dates) } },
  )
  return data
}
