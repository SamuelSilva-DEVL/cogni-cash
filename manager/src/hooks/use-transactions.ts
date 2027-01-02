import { keepPreviousData, useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { queryKeys } from "@/src/api/query-keys"
import {
  fetchTransactions,
  fetchAllTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
} from "@/src/api/services/finance"
import type { TransactionQueryFilters } from "@/src/api/types"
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

export function useExpenses(
  page = 1,
  perPage = 10,
  filters: TransactionQueryFilters = {},
) {
  const { access_token } = useAuth()

  return useQuery({
    queryKey: queryKeys.transactions.byType("EXPENSE", page, perPage, filters),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const data = await fetchTransactions("EXPENSE", page, perPage, filters)
      return {
        expenses: data.transactions.map(mapTransactionToExpense),
        total: data.total,
        returned: data.returned,
        page: data.page,
        pageSize: data.pageSize,
        hasNextPage: data.hasNextPage,
      }
    },
    enabled: !!access_token,
  })
}

export function useReceipts(
  page = 1,
  perPage = 10,
  filters: TransactionQueryFilters = {},
) {
  const { access_token } = useAuth()

  return useQuery({
    queryKey: queryKeys.transactions.byType("INCOME", page, perPage, filters),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const data = await fetchTransactions("INCOME", page, perPage, filters)
      return {
        receipts: data.transactions.map(mapTransactionToReceipt),
        total: data.total,
        returned: data.returned,
        page: data.page,
        pageSize: data.pageSize,
        hasNextPage: data.hasNextPage,
      }
    },
    enabled: !!access_token,
  })
}

export function useSubscriptions(
  page = 1,
  perPage = 10,
  filters: TransactionQueryFilters = {},
  enabled = true,
) {
  const { access_token } = useAuth()

  return useQuery({
    queryKey: queryKeys.transactions.byType("SUBSCRIPTION", page, perPage, filters),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const data = await fetchTransactions("SUBSCRIPTION", page, perPage, filters)
      return {
        subscriptions: data.transactions.map(mapTransactionToSubscription),
        total: data.total,
        returned: data.returned,
        page: data.page,
        pageSize: data.pageSize,
        hasNextPage: data.hasNextPage,
      }
    },
    enabled: enabled && !!access_token,
  })
}

export function useAllExpenses(
  filters: TransactionQueryFilters = {},
  enabled = true,
) {
  const { access_token } = useAuth()

  return useQuery({
    queryKey: queryKeys.transactions.allByType("EXPENSE", filters),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const transactions = await fetchAllTransactions("EXPENSE", filters)
      return transactions.map(mapTransactionToExpense)
    },
    enabled: enabled && !!access_token,
  })
}

export function useAllSubscriptions(
  filters: TransactionQueryFilters = {},
  enabled = true,
) {
  const { access_token } = useAuth()

  return useQuery({
    queryKey: queryKeys.transactions.allByType("SUBSCRIPTION", filters),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const transactions = await fetchAllTransactions("SUBSCRIPTION", filters)
      return transactions.map(mapTransactionToSubscription)
    },
    enabled: enabled && !!access_token,
  })
}

function mapExpenseKindToApi(
  type: Expense["type"],
): CreateTransactionInput["expenseKind"] {
  if (type === "fixo") return "FIXED"
  if (type === "parcelado") return "INSTALLMENT"
  return "VARIABLE"
}

function toExpenseInput(expense: Omit<Expense, "id">): CreateTransactionInput {
  const isInstallment = expense.type === "parcelado"

  return {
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
}

function toSubscriptionInput(
  subscription: Omit<Subscription, "id" | "category">,
): CreateTransactionInput {
  return {
    description: subscription.description,
    amount: subscription.value,
    date: toIsoDateTime(subscription.date),
    type: "SUBSCRIPTION",
    categoryName: CATEGORY_LABELS.assinatura,
  }
}

function toReceiptInput(receipt: Omit<Receipt, "id">): CreateTransactionInput {
  return {
    description: receipt.origin,
    amount: receipt.value,
    date: toIsoDateTime(receipt.date),
    type: "INCOME",
    recurrence: receipt.recurrence === "mensal" ? "MONTHLY" : "ONCE",
    source: receipt.origin,
  }
}

function invalidateTransactionQueries(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all })
  queryClient.invalidateQueries({ queryKey: queryKeys.budgets.all })
  queryClient.invalidateQueries({ queryKey: queryKeys.categories.all })
  queryClient.invalidateQueries({ queryKey: queryKeys.metrics.all })
  queryClient.invalidateQueries({ queryKey: ["analyst-snapshot"] })
}

export function useDeleteTransaction() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => deleteTransaction(id),
    onSuccess: () => invalidateTransactionQueries(queryClient),
  })
}

export function useCreateExpense() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (expense: Omit<Expense, "id">) => createTransaction(toExpenseInput(expense)),
    onSuccess: () => invalidateTransactionQueries(queryClient),
  })
}

export function useUpdateExpense() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (expense: Expense) =>
      updateTransaction(expense.id, toExpenseInput(expense)),
    onSuccess: () => invalidateTransactionQueries(queryClient),
  })
}

export function useCreateSubscription() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (subscription: Omit<Subscription, "id" | "category">) =>
      createTransaction(toSubscriptionInput(subscription)),
    onSuccess: () => invalidateTransactionQueries(queryClient),
  })
}

export function useUpdateSubscription() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (subscription: Subscription) =>
      updateTransaction(subscription.id, toSubscriptionInput(subscription)),
    onSuccess: () => invalidateTransactionQueries(queryClient),
  })
}

export function useCreateReceipt() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (receipt: Omit<Receipt, "id">) => createTransaction(toReceiptInput(receipt)),
    onSuccess: () => invalidateTransactionQueries(queryClient),
  })
}

export function useUpdateReceipt() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (receipt: Receipt) =>
      updateTransaction(receipt.id, toReceiptInput(receipt)),
    onSuccess: () => invalidateTransactionQueries(queryClient),
  })
}
