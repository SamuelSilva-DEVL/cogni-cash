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

export interface DashboardDateFilter {
  dateFrom?: string
  dateTo?: string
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
  year: number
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

export type FinancialHealthStatus =
  | "SAUDAVEL"
  | "ESTAVEL"
  | "ATENCAO"
  | "CRITICO"
  | "SEM_DADOS"

export type FinancialHealthDimensionStatus = Exclude<
  FinancialHealthStatus,
  "SEM_DADOS"
>

export type FinancialHealthDimensionKey =
  | "SAVINGS"
  | "COMMITMENT"
  | "LIMITS"
  | "GOALS"

export type FinancialHealthInsightCode =
  | "NO_INCOME"
  | "NEGATIVE_BALANCE"
  | "LOW_SAVINGS_RATE"
  | "HIGH_COMMITMENT"
  | "INSTALLMENT_RATIO_WARNING"
  | "HIGH_INSTALLMENT_RATIO"
  | "LIMIT_EXCEEDED"
  | "LIMIT_WARNING"
  | "GOAL_BEHIND"

export interface FinancialHealthReport {
  meta: {
    version: string
    generatedAt: string
    currency: string
    timezone: string
    missingData: Array<"INCOME" | "RECURRING_INCOME" | "LIMITS" | "GOALS">
  }
  period: {
    start: string
    end: string
    referenceDate: string
    daysElapsed: number
    daysTotal: number
  }
  score: {
    value: number | null
    status: FinancialHealthStatus
  }
  dimensions: Array<{
    key: FinancialHealthDimensionKey
    label: string
    score: number | null
    weight: number
    value: number | null
    unit: "PERCENT"
    status: FinancialHealthDimensionStatus | null
  }>
  summary: {
    income: { total: number; recurring: number; oneTime: number }
    expenses: {
      total: number
      byType: {
        FIXED: number
        VARIABLE: number
        SUBSCRIPTION: number
        INSTALLMENT: number
      }
    }
    balance: number
    savingsRate: number | null
  }
  commitments: {
    committedMonthly: number
    committedRatio: number | null
    installmentMonthly: number
    installmentRatio: number | null
    installmentStatus: "SAUDAVEL" | "ATENCAO" | "CRITICO" | null
    futureInstallments: {
      monthlyAmount: number
      remainingTotal: number
      lastInstallmentPeriod: string | null
    }
  }
  limits: {
    items: Array<{
      categoryId: string
      name: string
      limit: number
      spent: number
      usageRatio: number
      status: "OK" | "WARNING" | "EXCEEDED"
    }>
    withinLimitRatio: number | null
  }
  goals: {
    items: Array<{
      id: string
      name: string
      target: number
      current: number
      progressRatio: number
      expectedRatio: number | null
      deadline: string | null
      requiredMonthly: number
      status: "CONCLUIDA" | "NO_RITMO" | "ATRASADA"
    }>
  }
  insights: Array<{
    code: FinancialHealthInsightCode
    severity: "info" | "warning" | "critical"
    message: string
    refs: string[]
  }>
}
