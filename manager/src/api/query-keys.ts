import type { TransactionQueryFilters } from "@/src/api/types"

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
    monthlySummary: () => [...queryKeys.metrics.all, "monthly-summary"] as const,
    chart: (range: "DAY" | "WEEK" | "MONTH") =>
      [...queryKeys.metrics.all, "chart", range] as const,
    installments: (year: number) =>
      [...queryKeys.metrics.all, "installments", year] as const,
    recentMoviments: (page = 1, perPage = 10) =>
      [...queryKeys.metrics.all, "recent-moviments", page, perPage] as const,
  },
}
