export interface ApiGoal {
  id: string
  title: string
  targetAmount: string | number
  currentAmount: string | number
  deadline: string | null
  slug: string
  accountId: string
  createdAt: string
  updatedAt: string
}

export interface ApiGoalHistoryPoint {
  date: string
  year: number
  month: string
  amount: number
  value: number
}

export interface ApiTransaction {
  id: string
  description: string
  amount: string
  date: string
  type: "INCOME" | "EXPENSE" | "SUBSCRIPTION"
  expenseKind: "FIXED" | "VARIABLE" | "INSTALLMENT" | null
  recurrence: "ONCE" | "MONTHLY" | null
  categoryName: string | null
  source: string | null
  installmentStartsAt: string | null
  installmentEndsAt: string | null
  installmentAmount: string | null
  createdAt: string
}

export interface ApiCategory {
  id: string
  name: string
  createdAt: string
}

export interface GoalsListResponse {
  goals: ApiGoal[]
}

export interface GoalResponse {
  goal: ApiGoal
  history: ApiGoalHistoryPoint[]
}

export interface AddGoalContributionInput {
  amount: number
  date: string
}

export interface TransactionQueryFilters {
  search?: string
  categoryName?: string
  expenseKind?: "FIXED" | "VARIABLE" | "INSTALLMENT"
  recurrence?: "ONCE" | "MONTHLY"
  dateFrom?: string
  dateTo?: string
  amountMin?: number
  amountMax?: number
}

export interface TransactionsListResponse {
  transactions: ApiTransaction[]
  total: number
  returned: number
  page: number
  pageSize: number
  hasNextPage: boolean
}

export interface CategoriesListResponse {
  categories: ApiCategory[]
  total: number
}

export interface CreateGoalInput {
  title: string
  targetAmount: number
  currentAmount?: number
  deadline?: string
}

export type UpdateGoalInput = CreateGoalInput

export interface CreateTransactionInput {
  description: string
  amount: number
  date: string
  type: "INCOME" | "EXPENSE" | "SUBSCRIPTION"
  expenseKind?: "FIXED" | "VARIABLE" | "INSTALLMENT"
  recurrence?: "ONCE" | "MONTHLY"
  categoryName?: string
  source?: string
  installmentStartsAt?: string
  installmentEndsAt?: string
}

export interface CategoryBudgetItem {
  budgetId: string | null
  categoryId: string
  categoryName: string
  month: number
  year: number
  limit: number | null
  spent: number
  remaining: number | null
  percentUsed: number | null
  status: "ok" | "warning" | "exceeded" | "no_limit"
}

export interface BudgetsListResponse {
  month: number
  year: number
  items: CategoryBudgetItem[]
}

export interface CreateBudgetInput {
  categoryId?: string
  categoryName?: string
  limit: number
  month: number
  year: number
}

export interface UpdateBudgetInput {
  limit: number
}

export interface MonthlyMetric {
  total: number
  percentage: number
  metrics: string
}

export type MetricsChartRange = "DAY" | "WEEK" | "MONTH"

export interface MetricsChartPoint {
  periodo: string
  total: number
}

export interface MetricsChartResponse {
  transactions: MetricsChartPoint[]
}

export interface InstallmentChartItem {
  seriesId: string
  description: string
  amount: number
  currentInstallment: number
  installmentCount: number
}

export interface InstallmentChartMonth {
  month: number
  periodo: string
  total: number
  count: number
  installments: InstallmentChartItem[]
}

export interface InstallmentChartResponse {
  year: number
  years: number[]
  months: InstallmentChartMonth[]
}

export interface MonthlySummary {
  variableExpenses: MonthlyMetric
  fixedExpenses: MonthlyMetric
  subscriptions: MonthlyMetric
  incomes: MonthlyMetric
  rest: MonthlyMetric
}

export interface RecentMovimentMember {
  id: string
  role: "OWNER" | "DEPENDENT" | "VIEWER"
  user: {
    id: string
    name: string
    email: string
  }
}

export interface ApiRecentMoviment {
  id: string
  description: string
  amount: string | number
  date: string
  expenseKind: "FIXED" | "VARIABLE" | "INSTALLMENT" | null
  transactionType: "INCOME" | "EXPENSE" | "SUBSCRIPTION"
  createdAt: string
  updatedAt: string
  accountMember: RecentMovimentMember
}

export interface RecentMovimentsListResponse {
  recentMoviments: ApiRecentMoviment[]
  total: number
  returned: number
  page: number
  pageSize: number
  hasNextPage: boolean
}
