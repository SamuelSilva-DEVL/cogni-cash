import { Goal, Expense, Receipt, Subscription } from "@/src/types"
import { ApiGoal, ApiGoalHistoryPoint, ApiTransaction } from "./types"

const CATEGORY_SLUG_MAP: Record<string, Expense["category"]> = {
  alimentacao: "alimentacao",
  alimentação: "alimentacao",
  transporte: "transporte",
  moradia: "moradia",
  saude: "saude",
  saúde: "saude",
  educacao: "educacao",
  educação: "educacao",
  lazer: "lazer",
  assinatura: "assinatura",
  outros: "outros",
}

function normalizeCategoryName(name: string | null | undefined): Expense["category"] {
  if (!name) return "outros"
  const key = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
  return CATEGORY_SLUG_MAP[key] ?? "outros"
}

export function mapApiGoalToGoal(
  apiGoal: ApiGoal,
  history: ApiGoalHistoryPoint[] = [],
): Goal {
  return {
    id: apiGoal.id,
    name: apiGoal.title,
    totalValue: Number(apiGoal.targetAmount),
    currentValue: Number(apiGoal.currentAmount),
    deadlineDate: apiGoal.deadline
      ? new Date(apiGoal.deadline).toISOString().split("T")[0]
      : new Date().toISOString().split("T")[0],
    category: "outros",
    icon: "🎯",
    active: true,
    createdAt: apiGoal.createdAt,
    history: history.map((point) => ({
      date: point.date,
      year: Number(point.year),
      month: point.month,
      amount: Number(point.amount),
      value: Number(point.value),
    })),
  }
}

function mapExpenseKind(
  expenseKind: ApiTransaction["expenseKind"],
): Expense["type"] {
  if (expenseKind === "FIXED") return "fixo"
  if (expenseKind === "INSTALLMENT") return "parcelado"
  return "variavel"
}

export function mapTransactionToExpense(transaction: ApiTransaction): Expense {
  return {
    id: transaction.id,
    value: Number(transaction.amount),
    category: normalizeCategoryName(transaction.categoryName),
    type: mapExpenseKind(transaction.expenseKind),
    date: transaction.date.split("T")[0],
    description: transaction.description,
    installmentStartsAt: transaction.installmentStartsAt
      ? transaction.installmentStartsAt.split("T")[0]
      : null,
    installmentEndsAt: transaction.installmentEndsAt
      ? transaction.installmentEndsAt.split("T")[0]
      : null,
    installmentAmount:
      transaction.installmentAmount != null
        ? Number(transaction.installmentAmount)
        : null,
  }
}

export function mapTransactionToSubscription(transaction: ApiTransaction): Subscription {
  return {
    id: transaction.id,
    value: Number(transaction.amount),
    category: normalizeCategoryName(transaction.categoryName),
    date: transaction.date.split("T")[0],
    description: transaction.description,
  }
}

export function mapTransactionToReceipt(transaction: ApiTransaction): Receipt {
  return {
    id: transaction.id,
    value: Number(transaction.amount),
    origin: transaction.source || transaction.description,
    date: transaction.date.split("T")[0],
    recurrence: transaction.recurrence === "MONTHLY" ? "mensal" : "unico",
  }
}

export function toIsoDateTime(date: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return `${date}T12:00:00.000Z`
  }

  return new Date(date).toISOString()
}
