import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { queryKeys } from "@/src/api/query-keys"
import {
  fetchTransactions,
  createTransaction,
  deleteTransaction,
} from "@/src/api/services/finance"
import {
  mapTransactionToExpense,
  mapTransactionToReceipt,
  mapTransactionToSubscription,
  toIsoDateTime,
} from "@/src/api/mappers"
import { CreateTransactionInput } from "@/src/api/types"
import { Expense, Receipt, Subscription } from "@/src/types"
import { toMonthStartDate } from "@/src/lib/installment"
import { CATEGORY_LABELS } from "@/src/lib/mockData"
import { useAuth } from "@/src/contexts/authContext"

export function useExpenses(page = 1) {
  const { access_token } = useAuth()

  return useQuery({
    queryKey: queryKeys.transactions.byType("EXPENSE", page),
    queryFn: async () => {
      const data = await fetchTransactions("EXPENSE", page)
      return {
        expenses: data.transactions.map(mapTransactionToExpense),
        total: data.total,
        page: data.page,
        pageSize: data.pageSize,
      }
    },
    enabled: !!access_token,
  })
}

export function useReceipts(page = 1) {
  const { access_token } = useAuth()

  return useQuery({
    queryKey: queryKeys.transactions.byType("INCOME", page),
    queryFn: async () => {
      const data = await fetchTransactions("INCOME", page)
      return {
        receipts: data.transactions.map(mapTransactionToReceipt),
        total: data.total,
        page: data.page,
        pageSize: data.pageSize,
      }
    },
    enabled: !!access_token,
  })
}

export function useSubscriptions(page = 1) {
  const { access_token } = useAuth()

  return useQuery({
    queryKey: queryKeys.transactions.byType("SUBSCRIPTION", page),
    queryFn: async () => {
      const data = await fetchTransactions("SUBSCRIPTION", page)
      return {
        subscriptions: data.transactions.map(mapTransactionToSubscription),
        total: data.total,
        page: data.page,
        pageSize: data.pageSize,
      }
    },
    enabled: !!access_token,
  })
}

function mapExpenseKindToApi(
  type: Expense["type"],
): CreateTransactionInput["expenseKind"] {
  if (type === "fixo") return "FIXED"
  if (type === "parcelado") return "INSTALLMENT"
  return "VARIABLE"
}

export function useDeleteTransaction() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => deleteTransaction(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.budgets.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.categories.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.metrics.all })
      queryClient.invalidateQueries({ queryKey: ["analyst-snapshot"] })
    },
  })
}

export function useCreateExpense() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (expense: Omit<Expense, "id">) => {
      const isInstallment = expense.type === "parcelado"

      const input: CreateTransactionInput = {
        description: expense.description,
        amount: expense.value,
        date: toIsoDateTime(expense.date),
        type: "EXPENSE",
        expenseKind: mapExpenseKindToApi(expense.type),
        categoryName: CATEGORY_LABELS[expense.category] ?? expense.category,
        ...(isInstallment &&
        expense.installmentStartsAt &&
        expense.installmentEndsAt
          ? {
              installmentStartsAt: toIsoDateTime(toMonthStartDate(expense.installmentStartsAt)),
              installmentEndsAt: toIsoDateTime(toMonthStartDate(expense.installmentEndsAt)),
            }
          : {}),
      }
      return createTransaction(input)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.budgets.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.categories.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.metrics.all })
    },
  })
}

export function useCreateSubscription() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (subscription: Omit<Subscription, "id" | "category">) => {
      const input: CreateTransactionInput = {
        description: subscription.description,
        amount: subscription.value,
        date: toIsoDateTime(subscription.date),
        type: "SUBSCRIPTION",
        categoryName: CATEGORY_LABELS.assinatura,
      }
      return createTransaction(input)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.categories.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.metrics.all })
    },
  })
}

export function useCreateReceipt() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (receipt: Omit<Receipt, "id">) => {
      const input: CreateTransactionInput = {
        description: receipt.origin,
        amount: receipt.value,
        date: toIsoDateTime(receipt.date),
        type: "INCOME",
        recurrence: receipt.recurrence === "mensal" ? "MONTHLY" : "ONCE",
        source: receipt.origin,
      }
      return createTransaction(input)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.metrics.all })
    },
  })
}
