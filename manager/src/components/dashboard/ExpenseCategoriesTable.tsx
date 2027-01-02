import React, { useMemo, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/src/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/src/components/ui/select"
import { Skeleton } from "@/src/components/ui/skeleton"
import { dashboardTransactionDates } from "@/src/lib/dashboard-dates"
import { useAllExpenses, useAllSubscriptions } from "@/src/hooks/use-transactions"
import type { DashboardDateFilter } from "@/src/api/types"
import { getCategoryExpenses } from "@/src/lib/financial-calculations"
import { formatCurrency } from "@/src/lib/utils"
import { CATEGORY_LABELS } from "@/src/lib/mockData"
import type { Expense, Subscription } from "@/src/types"

type SpendingFilter = "all" | Expense["type"] | "assinatura"

const FILTERS: { value: SpendingFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "fixo", label: "Fixas" },
  { value: "variavel", label: "Variáveis" },
  { value: "parcelado", label: "Parcelamentos" },
  { value: "assinatura", label: "Assinaturas" },
]

const EXPENSE_KIND = {
  fixo: "FIXED",
  variavel: "VARIABLE",
  parcelado: "INSTALLMENT",
} as const

const categoryColors: Record<string, string> = {
  alimentacao: "bg-amber-500",
  transporte: "bg-blue-500",
  moradia: "bg-slate-600",
  saude: "bg-red-500",
  educacao: "bg-indigo-500",
  lazer: "bg-pink-500",
  assinatura: "bg-violet-500",
  outros: "bg-slate-500",
}

function subscriptionAsExpense(subscription: Subscription): Expense {
  return {
    id: subscription.id,
    value: subscription.value,
    category: subscription.category,
    type: "fixo",
    date: subscription.date,
    description: subscription.description,
    installmentStartsAt: null,
    installmentEndsAt: null,
    installmentAmount: null,
  }
}

export const ExpenseCategoriesTable = ({
  dates = {},
}: {
  dates?: DashboardDateFilter
}) => {
  const [filter, setFilter] = useState<SpendingFilter>("all")
  const monthRange = dashboardTransactionDates(dates)
  const hasCustomDates = Boolean(dates.dateFrom || dates.dateTo)
  const expenseKind = filter === "fixo" || filter === "variavel" || filter === "parcelado"
    ? EXPENSE_KIND[filter]
    : undefined
  const expensesQuery = useAllExpenses(
    expenseKind ? { ...monthRange, expenseKind } : monthRange,
    filter !== "assinatura",
  )
  const subscriptionsQuery = useAllSubscriptions(
    monthRange,
    filter === "assinatura",
  )

  const categories = useMemo(() => {
    const records =
      filter === "assinatura"
        ? (subscriptionsQuery.data ?? []).map(subscriptionAsExpense)
        : expensesQuery.data ?? []
    return getCategoryExpenses(records)
  }, [filter, expensesQuery.data, subscriptionsQuery.data])

  const isLoading =
    filter === "assinatura"
      ? subscriptionsQuery.isLoading || subscriptionsQuery.isPlaceholderData
      : expensesQuery.isLoading || expensesQuery.isPlaceholderData
  const isError = filter === "assinatura" ? subscriptionsQuery.isError : expensesQuery.isError

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="space-y-1.5">
          <CardTitle className="text-lg">
            {hasCustomDates
              ? "Gastos por categorias no período"
              : "Gastos por categorias no mês"}
          </CardTitle>
          <CardDescription>
            {hasCustomDates
              ? "Quanto cada categoria representa nos gastos do intervalo selecionado."
              : "Quanto cada categoria representa nos gastos deste mês."}
          </CardDescription>
        </div>
        <Select value={filter} onValueChange={(value) => setFilter(value as SpendingFilter)}>
          <SelectTrigger className="w-[168px] shrink-0" aria-label="Tipo de gasto">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FILTERS.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        ) : isError ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {hasCustomDates
              ? "Não foi possível carregar os gastos deste período."
              : "Não foi possível carregar os gastos deste mês."}
          </p>
        ) : categories.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {filter === "all"
              ? "Registre despesas para ver a distribuição por categoria."
              : hasCustomDates
                ? "Nenhum gasto desse tipo neste período."
                : "Nenhum gasto desse tipo neste mês."}
          </p>
        ) : (
          <div className="space-y-4">
            {categories.map((category) => (
              <div key={category.category} className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-foreground">
                    {CATEGORY_LABELS[category.category] || category.category}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm tabular-nums text-muted-foreground">
                      {formatCurrency(category.value)}
                    </span>
                    <span className="min-w-[3rem] text-right font-mono text-sm font-semibold tabular-nums text-foreground">
                      {category.percentage}%
                    </span>
                  </div>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-2 rounded-full transition-all duration-500 ${categoryColors[category.category] || "bg-slate-500"}`}
                    style={{ width: `${category.percentage}%` }}
                    role="progressbar"
                    aria-valuenow={category.percentage}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${CATEGORY_LABELS[category.category] || category.category}: ${category.percentage}%`}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
