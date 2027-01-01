export type HealthKind =
  | "INCOME_RECURRING"
  | "INCOME_ONE_TIME"
  | "FIXED"
  | "VARIABLE"
  | "SUBSCRIPTION"
  | "INSTALLMENT"

export type HealthLedgerEntry = {
  seriesId: string
  kind: HealthKind
  amountCents: number
  installmentAmountCents: number | null
  /** Calendar date in America/Sao_Paulo, YYYY-MM-DD. */
  date: string
  /** Inclusive first month, YYYY-MM. */
  startPeriod: string
  /** Inclusive last month, YYYY-MM. Null means open-ended. */
  endPeriod: string | null
  categoryId: string | null
  /** Month of this stored row, YYYY-MM. */
  period: string
}

export type HealthBudgetInput = {
  categoryId: string
  name: string
  limitCents: number
}

export type HealthGoalInput = {
  id: string
  name: string
  targetCents: number
  currentCents: number
  /** Goal start as YYYY-MM-DD. The schema has no start date, so this is createdAt. */
  startedAt: string
  deadline: string | null
}

export type HealthPeriod = {
  year: number
  month: number
  start: string
  end: string
  referenceDate: string
  daysElapsed: number
  daysTotal: number
}

export type HealthStatus =
  | "SAUDAVEL"
  | "ESTAVEL"
  | "ATENCAO"
  | "CRITICO"
  | "SEM_DADOS"

export type DimensionKey = "SAVINGS" | "COMMITMENT" | "LIMITS" | "GOALS"

export type DimensionStatus = Exclude<HealthStatus, "SEM_DADOS">

export type MissingDataCode =
  | "INCOME"
  | "RECURRING_INCOME"
  | "LIMITS"
  | "GOALS"

export type InsightCode =
  | "NO_INCOME"
  | "NEGATIVE_BALANCE"
  | "LOW_SAVINGS_RATE"
  | "HIGH_COMMITMENT"
  | "INSTALLMENT_RATIO_WARNING"
  | "HIGH_INSTALLMENT_RATIO"
  | "LIMIT_EXCEEDED"
  | "LIMIT_WARNING"
  | "GOAL_BEHIND"

export type InsightSeverity = "info" | "warning" | "critical"

export type LimitStatus = "OK" | "WARNING" | "EXCEEDED"

export type GoalPaceStatus = "CONCLUIDA" | "NO_RITMO" | "ATRASADA"

export type InstallmentStatus = "SAUDAVEL" | "ATENCAO" | "CRITICO"

export type FinancialHealthReport = {
  meta: {
    version: string
    generatedAt: string
    currency: string
    timezone: string
    missingData: MissingDataCode[]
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
    status: HealthStatus
  }
  dimensions: Array<{
    key: DimensionKey
    label: string
    score: number | null
    weight: number
    value: number | null
    unit: "PERCENT"
    status: DimensionStatus | null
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
    installmentStatus: InstallmentStatus | null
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
      status: LimitStatus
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
      status: GoalPaceStatus
    }>
  }
  insights: Array<{
    code: InsightCode
    severity: InsightSeverity
    message: string
    refs: string[]
  }>
}
