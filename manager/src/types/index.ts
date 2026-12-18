export interface GoalHistoryPoint {
  date: string
  year: number
  month: string
  amount: number
  value: number
}

export interface Goal {
  id: string
  name: string
  totalValue: number
  currentValue: number
  deadlineDate: string
  category: 'casa' | 'viagem' | 'educacao' | 'investimento' | 'outros'
  icon: string
  active: boolean
  createdAt: string
  history?: GoalHistoryPoint[]
}

export interface Expense {
  id: string
  value: number
  category: 'alimentacao' | 'transporte' | 'moradia' | 'saude' | 'educacao' | 'lazer' | 'assinatura' | 'outros'
  type: 'fixo' | 'variavel' | 'parcelado'
  date: string
  description: string
  installmentStartsAt: string | null
  installmentEndsAt: string | null
  installmentAmount: number | null
}

export interface Receipt {
  id: string
  value: number
  origin: string
  date: string
  recurrence: 'unico' | 'mensal'
}

export interface Subscription {
  id: string
  value: number
  category: Expense['category']
  date: string
  description: string
}

export interface FinancialHealth {
  score: number
  status: 'excelente' | 'bom' | 'atencao' | 'critico'
  factors: {
    expenseRatio: number
    savingsRate: number
    goalsOnTrack: number
  }
}

export interface CategoryExpense {
  category: string
  value: number
  percentage: number
}
