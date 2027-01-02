import type { DashboardDateFilter, TransactionQueryFilters } from "@/src/api/types"

export const queryKeys = {
  goals: {
    all: ["goals"] as const,
    list: (page = 1) => [...queryKeys.goals.all, "list", page] as const,
    detail: (id: string) => [...queryKeys.goals.all, "detail", id] as const,
  },
  transactions: {
    all: ["transactions"] as const,
    byType: (
      type: "INCOME" | "EXPENSE" | "SUBSCRIPTION",
      page = 1,
      perPage = 10,
      filters: TransactionQueryFilters = {},
    ) => [...queryKeys.transactions.all, type, page, perPage, filters] as const,
    allByType: (
      type: "INCOME" | "EXPENSE" | "SUBSCRIPTION",
      filters: TransactionQueryFilters = {},
    ) => [...queryKeys.transactions.all, type, "all", filters] as const,
  },
  categories: {
    all: ["categories"] as const,
    list: () => [...queryKeys.categories.all, "list"] as const,
  },
  budgets: {
    all: ["budgets"] as const,
    list: (month: number, year: number) =>
      [...queryKeys.budgets.all, "list", month, year] as const,
  },
  metrics: {
    all: ["metrics"] as const,
    monthlySummary: (dates: DashboardDateFilter = {}) =>
      [...queryKeys.metrics.all, "monthly-summary", dates] as const,
    chart: (range: "DAY" | "WEEK" | "MONTH", dates: DashboardDateFilter = {}) =>
      [...queryKeys.metrics.all, "chart", range, dates] as const,
    installments: (year: number, dates: DashboardDateFilter = {}) =>
      [...queryKeys.metrics.all, "installments", year, dates] as const,
    financialHealth: (period?: string) =>
      [...queryKeys.metrics.all, "financial-health", period ?? "current"] as const,
  },
}
