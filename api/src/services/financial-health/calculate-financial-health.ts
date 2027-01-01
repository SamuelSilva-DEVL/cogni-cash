import { centsToDecimalString, formatBrlFromCents } from "@/services/analyst/money"
import {
  calendarDateInSaoPaulo,
  daysInMonth,
  formatIsoDate,
  getCurrentYearMonth,
} from "@/utils/timezone-date"
import {
  COMMITMENT_CRITICAL_MIN,
  COMMITMENT_HEALTHY_MAX,
  DIMENSION_LABEL,
  DIMENSION_WEIGHT,
  FINANCIAL_HEALTH_CURRENCY,
  FINANCIAL_HEALTH_TIMEZONE,
  FINANCIAL_HEALTH_VERSION,
  INSTALLMENT_CRITICAL_MIN,
  INSTALLMENT_HEALTHY_MAX,
  LIMIT_WARNING_RATIO,
  LOW_SAVINGS_RATE,
  SAVINGS_RATE_TARGET,
  SCORE_ATTENTION,
  SCORE_HEALTHY,
  SCORE_STABLE,
} from "./constants"
import type {
  DimensionKey,
  DimensionStatus,
  FinancialHealthReport,
  GoalPaceStatus,
  HealthBudgetInput,
  HealthGoalInput,
  HealthKind,
  HealthLedgerEntry,
  HealthPeriod,
  InsightCode,
  InsightSeverity,
  InstallmentStatus,
  LimitStatus,
  MissingDataCode,
} from "./types"

const DIMENSION_ORDER: DimensionKey[] = [
  "SAVINGS",
  "COMMITMENT",
  "LIMITS",
  "GOALS",
]

const SEVERITY_ORDER: Record<InsightSeverity, number> = {
  critical: 0,
  warning: 1,
  info: 2,
}

type Occurrence = {
  kind: HealthKind
  amountCents: number
  categoryId: string | null
}

type GoalAssessment = {
  item: FinancialHealthReport["goals"]["items"][number]
  paceRatio: number | null
}

function periodIndex(period: string) {
  const year = Number(period.slice(0, 4))
  const month = Number(period.slice(5, 7))
  return year * 12 + (month - 1)
}

function periodKey(year: number, month: number) {
  return `${year}-${String(month).padStart(2, "0")}`
}

function dayNumber(isoDate: string) {
  const year = Number(isoDate.slice(0, 4))
  const month = Number(isoDate.slice(5, 7))
  const day = Number(isoDate.slice(8, 10))
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000)
}

function roundRatio(value: number) {
  return Math.round(value * 10000) / 10000
}

function centsToReais(cents: number) {
  return Number(centsToDecimalString(cents))
}

function scaledThreshold(threshold: number) {
  return Math.round(threshold * 10000)
}

function exceeds(numerator: number, denominator: number, threshold: number) {
  return numerator * 10000 > denominator * scaledThreshold(threshold)
}

function below(numerator: number, denominator: number, threshold: number) {
  return numerator * 10000 < denominator * scaledThreshold(threshold)
}

function atLeast(numerator: number, denominator: number, threshold: number) {
  return numerator * 10000 >= denominator * scaledThreshold(threshold)
}

function clampScore(value: number) {
  return Math.round(Math.min(100, Math.max(0, value)))
}

function percentLabel(ratio: number) {
  return `${Math.round(ratio * 100)}%`
}

export function statusFromScore(score: number): DimensionStatus {
  if (score >= SCORE_HEALTHY) return "SAUDAVEL"
  if (score >= SCORE_STABLE) return "ESTAVEL"
  if (score >= SCORE_ATTENTION) return "ATENCAO"
  return "CRITICO"
}

function displayWeight(points: number, totalPoints: number) {
  if (points === 0 || totalPoints === 0) return 0
  return Math.round((points / totalPoints) * 10000) / 10000
}

function weightPoints(weight: number) {
  return Math.round(weight * 100)
}

export function describePeriod(
  year: number,
  month: number,
  now = new Date(),
): HealthPeriod {
  const today = formatIsoDate(calendarDateInSaoPaulo(now))
  const start = formatIsoDate({ year, month, day: 1 })
  const daysTotal = daysInMonth(year, month)
  const end = formatIsoDate({ year, month, day: daysTotal })

  if (today < start) {
    return {
      year,
      month,
      start,
      end,
      referenceDate: start,
      daysElapsed: 0,
      daysTotal,
    }
  }

  if (today > end) {
    return {
      year,
      month,
      start,
      end,
      referenceDate: end,
      daysElapsed: daysTotal,
      daysTotal,
    }
  }

  return {
    year,
    month,
    start,
    end,
    referenceDate: today,
    daysElapsed: Number(today.slice(8, 10)),
    daysTotal,
  }
}

/** Default month is the civil month in America/Sao_Paulo, not the server clock. */
export function resolveRequestedPeriod(
  period: string | undefined,
  now = new Date(),
): HealthPeriod {
  if (!period) {
    const current = getCurrentYearMonth(now)
    return describePeriod(current.year, current.month, now)
  }

  return describePeriod(
    Number(period.slice(0, 4)),
    Number(period.slice(5, 7)),
    now,
  )
}

function isPointKind(kind: HealthKind) {
  return kind === "VARIABLE" || kind === "INCOME_ONE_TIME"
}

function isIncomeKind(kind: HealthKind) {
  return kind === "INCOME_RECURRING" || kind === "INCOME_ONE_TIME"
}

function toOccurrence(entry: HealthLedgerEntry, amountCents: number): Occurrence {
  return {
    kind: entry.kind,
    amountCents,
    categoryId: entry.categoryId,
  }
}

/**
 * One occurrence per repeating series, plus every one-off whose date falls in the month.
 * Installments use the parcel amount, never the contract total.
 */
export function materializeMonth(
  entries: HealthLedgerEntry[],
  period: string,
): Occurrence[] {
  const bySeries = new Map<string, HealthLedgerEntry[]>()

  for (const entry of entries) {
    const rows = bySeries.get(entry.seriesId) ?? []
    rows.push(entry)
    bySeries.set(entry.seriesId, rows)
  }

  const occurrences: Occurrence[] = []

  for (const rows of bySeries.values()) {
    for (const row of rows) {
      if (!isPointKind(row.kind)) continue
      if (row.date.slice(0, 7) !== period) continue
      occurrences.push(toOccurrence(row, row.amountCents))
    }

    const candidates = rows
      .filter((row) => !isPointKind(row.kind) && row.period <= period)
      .sort(
        (left, right) =>
          left.period.localeCompare(right.period) ||
          left.date.localeCompare(right.date),
      )

    const template = candidates[candidates.length - 1]
    if (!template) continue
    if (template.startPeriod > period) continue
    if (template.endPeriod && template.endPeriod < period) continue

    if (template.kind === "INSTALLMENT") {
      if (!template.endPeriod || template.installmentAmountCents == null) {
        continue
      }
      occurrences.push(toOccurrence(template, template.installmentAmountCents))
      continue
    }

    occurrences.push(toOccurrence(template, template.amountCents))
  }

  return occurrences
}

function projectFutureInstallments(entries: HealthLedgerEntry[], period: string) {
  const latestBySeries = new Map<string, HealthLedgerEntry>()

  for (const entry of entries) {
    if (entry.kind !== "INSTALLMENT") continue
    const current = latestBySeries.get(entry.seriesId)
    if (!current || entry.period > current.period) {
      latestBySeries.set(entry.seriesId, entry)
    }
  }

  const target = periodIndex(period)
  let monthlyCents = 0
  let remainingCents = 0
  let lastPeriod: string | null = null

  for (const entry of latestBySeries.values()) {
    if (!entry.endPeriod || entry.installmentAmountCents == null) continue

    const start = periodIndex(entry.startPeriod)
    const end = periodIndex(entry.endPeriod)
    const firstRemaining = Math.max(start, target + 1)
    if (firstRemaining > end) continue

    const months = end - firstRemaining + 1
    monthlyCents += entry.installmentAmountCents
    remainingCents += entry.installmentAmountCents * months

    if (!lastPeriod || entry.endPeriod > lastPeriod) {
      lastPeriod = entry.endPeriod
    }
  }

  return { monthlyCents, remainingCents, lastPeriod }
}

function monthsLeft(referenceDate: string, deadline: string) {
  const months =
    periodIndex(deadline.slice(0, 7)) - periodIndex(referenceDate.slice(0, 7)) + 1
  return Math.max(1, months)
}

function assessGoal(
  goal: HealthGoalInput,
  referenceDate: string,
): GoalAssessment | null {
  if (goal.targetCents <= 0) return null

  const currentCents = Math.max(0, goal.currentCents)
  const completed = currentCents >= goal.targetCents
  const progressRatio = roundRatio(
    Math.min(1, currentCents / goal.targetCents),
  )

  if (!goal.deadline) {
    return {
      paceRatio: completed ? 1 : null,
      item: {
        id: goal.id,
        name: goal.name,
        target: centsToReais(goal.targetCents),
        current: centsToReais(currentCents),
        progressRatio,
        expectedRatio: null,
        deadline: null,
        requiredMonthly: 0,
        status: completed ? "CONCLUIDA" : "NO_RITMO",
      },
    }
  }

  const totalDays = dayNumber(goal.deadline) - dayNumber(goal.startedAt)
  const elapsedDays = dayNumber(referenceDate) - dayNumber(goal.startedAt)
  const expectedRatioRaw =
    totalDays <= 0
      ? elapsedDays >= 0
        ? 1
        : 0
      : Math.min(1, Math.max(0, elapsedDays / totalDays))
  const expectedCents =
    totalDays <= 0
      ? elapsedDays >= 0
        ? goal.targetCents
        : 0
      : Math.min(
          goal.targetCents,
          Math.max(
            0,
            Math.round((goal.targetCents * elapsedDays) / totalDays),
          ),
        )

  const paceRatio =
    completed || expectedRatioRaw <= 0
      ? 1
      : Math.min(1, currentCents / goal.targetCents / expectedRatioRaw)

  let status: GoalPaceStatus
  if (completed) status = "CONCLUIDA"
  else if (currentCents >= expectedCents) status = "NO_RITMO"
  else status = "ATRASADA"

  const remaining = Math.max(goal.targetCents - currentCents, 0)
  const requiredMonthly =
    remaining === 0
      ? 0
      : centsToReais(
          Math.round(remaining / monthsLeft(referenceDate, goal.deadline)),
        )

  return {
    paceRatio,
    item: {
      id: goal.id,
      name: goal.name,
      target: centsToReais(goal.targetCents),
      current: centsToReais(currentCents),
      progressRatio,
      expectedRatio: roundRatio(expectedRatioRaw),
      deadline: goal.deadline,
      requiredMonthly,
      status,
    },
  }
}

function limitStatus(spentCents: number, limitCents: number): LimitStatus {
  if (spentCents > limitCents) return "EXCEEDED"
  if (atLeast(spentCents, limitCents, LIMIT_WARNING_RATIO)) return "WARNING"
  return "OK"
}

function buildLimits(
  occurrences: Occurrence[],
  budgets: HealthBudgetInput[],
) {
  const spentByCategory = new Map<string, number>()

  for (const occurrence of occurrences) {
    if (!occurrence.categoryId) continue
    if (isIncomeKind(occurrence.kind)) continue
    // Subscriptions stay out of category spend, matching BudgetQueryService.
    if (occurrence.kind === "SUBSCRIPTION") continue
    spentByCategory.set(
      occurrence.categoryId,
      (spentByCategory.get(occurrence.categoryId) ?? 0) + occurrence.amountCents,
    )
  }

  const items = budgets
    .filter((budget) => budget.limitCents > 0)
    .map((budget) => {
      const spentCents = spentByCategory.get(budget.categoryId) ?? 0
      return {
        categoryId: budget.categoryId,
        name: budget.name,
        limitCents: budget.limitCents,
        spentCents,
        limit: centsToReais(budget.limitCents),
        spent: centsToReais(spentCents),
        usageRatio: roundRatio(spentCents / budget.limitCents),
        status: limitStatus(spentCents, budget.limitCents),
      }
    })
    .sort(
      (left, right) =>
        left.name.localeCompare(right.name, "pt-BR") ||
        left.categoryId.localeCompare(right.categoryId),
    )

  if (items.length === 0) {
    return { items, withinLimitRatio: null, score: null }
  }

  const within = items.filter((item) => item.status !== "EXCEEDED").length
  const ratio = within / items.length

  return {
    items,
    withinLimitRatio: roundRatio(ratio),
    score: Math.round(ratio * 100),
  }
}

function savingsScore(rate: number) {
  return clampScore((rate / SAVINGS_RATE_TARGET) * 100)
}

function installmentStatusFromCents(
  installmentCents: number,
  incomeCents: number,
): InstallmentStatus | null {
  if (incomeCents <= 0) return null
  if (exceeds(installmentCents, incomeCents, INSTALLMENT_CRITICAL_MIN)) {
    return "CRITICO"
  }
  if (exceeds(installmentCents, incomeCents, INSTALLMENT_HEALTHY_MAX)) {
    return "ATENCAO"
  }
  return "SAUDAVEL"
}

function commitmentScoreFromCents(committedCents: number, recurringCents: number) {
  if (!exceeds(committedCents, recurringCents, COMMITMENT_HEALTHY_MAX)) {
    return 100
  }

  if (atLeast(committedCents, recurringCents, COMMITMENT_CRITICAL_MIN)) {
    return 0
  }

  const ratio = committedCents / recurringCents
  const span = COMMITMENT_CRITICAL_MIN - COMMITMENT_HEALTHY_MAX
  return clampScore(((COMMITMENT_CRITICAL_MIN - ratio) / span) * 100)
}

function pushInsight(
  insights: FinancialHealthReport["insights"],
  code: InsightCode,
  severity: InsightSeverity,
  message: string,
  refs: string[] = [],
) {
  insights.push({ code, severity, message, refs })
}

export function buildFinancialHealth(input: {
  period: HealthPeriod
  entries: HealthLedgerEntry[]
  budgets: HealthBudgetInput[]
  goals: HealthGoalInput[]
  generatedAt: string
}): FinancialHealthReport {
  const periodKeyValue = periodKey(input.period.year, input.period.month)
  const occurrences = materializeMonth(input.entries, periodKeyValue)

  let recurringIncomeCents = 0
  let oneTimeIncomeCents = 0
  const expenseCents = {
    FIXED: 0,
    VARIABLE: 0,
    SUBSCRIPTION: 0,
    INSTALLMENT: 0,
  }

  for (const occurrence of occurrences) {
    if (occurrence.kind === "INCOME_RECURRING") {
      recurringIncomeCents += occurrence.amountCents
    } else if (occurrence.kind === "INCOME_ONE_TIME") {
      oneTimeIncomeCents += occurrence.amountCents
    } else {
      expenseCents[occurrence.kind] += occurrence.amountCents
    }
  }

  const incomeCents = recurringIncomeCents + oneTimeIncomeCents
  const totalExpenseCents =
    expenseCents.FIXED +
    expenseCents.VARIABLE +
    expenseCents.SUBSCRIPTION +
    expenseCents.INSTALLMENT
  const balanceCents = incomeCents - totalExpenseCents
  const committedCents =
    expenseCents.FIXED + expenseCents.SUBSCRIPTION + expenseCents.INSTALLMENT

  const savingsRate =
    incomeCents > 0 ? roundRatio(balanceCents / incomeCents) : null
  const savings =
    incomeCents > 0 ? savingsScore(balanceCents / incomeCents) : null

  const committedRatio =
    recurringIncomeCents > 0
      ? roundRatio(committedCents / recurringIncomeCents)
      : null
  const installmentRatio =
    incomeCents > 0
      ? roundRatio(expenseCents.INSTALLMENT / incomeCents)
      : null
  const installmentStatus = installmentStatusFromCents(
    expenseCents.INSTALLMENT,
    incomeCents,
  )
  const commitment =
    recurringIncomeCents > 0
      ? commitmentScoreFromCents(committedCents, recurringIncomeCents)
      : null

  const limits = buildLimits(occurrences, input.budgets)

  const assessedGoals = input.goals
    .map((goal) => assessGoal(goal, input.period.referenceDate))
    .filter((goal): goal is GoalAssessment => goal !== null)
    .sort(
      (left, right) =>
        left.item.name.localeCompare(right.item.name, "pt-BR") ||
        left.item.id.localeCompare(right.item.id),
    )

  const paced = assessedGoals.filter((goal) => goal.paceRatio !== null)
  const goalAverage =
    paced.length === 0
      ? null
      : paced.reduce((sum, goal) => sum + (goal.paceRatio ?? 0), 0) /
        paced.length
  const goalsScore = goalAverage === null ? null : Math.round(goalAverage * 100)
  const goalsValue = goalAverage === null ? null : roundRatio(goalAverage)

  const scores: Record<DimensionKey, number | null> = {
    SAVINGS: savings,
    COMMITMENT: commitment,
    LIMITS: limits.score,
    GOALS: goalsScore,
  }
  const values: Record<DimensionKey, number | null> = {
    SAVINGS: savingsRate,
    COMMITMENT: committedRatio,
    LIMITS: limits.withinLimitRatio,
    GOALS: goalsValue,
  }

  const points: Record<DimensionKey, number> = {
    SAVINGS: weightPoints(DIMENSION_WEIGHT.SAVINGS),
    COMMITMENT: weightPoints(DIMENSION_WEIGHT.COMMITMENT),
    LIMITS: weightPoints(DIMENSION_WEIGHT.LIMITS),
    GOALS: weightPoints(DIMENSION_WEIGHT.GOALS),
  }

  const activePoints = DIMENSION_ORDER.reduce((sum, key) => {
    return scores[key] === null ? sum : sum + points[key]
  }, 0)

  const dimensions = DIMENSION_ORDER.map((key) => {
    const score = scores[key]
    return {
      key,
      label: DIMENSION_LABEL[key],
      score,
      weight:
        score === null || activePoints === 0
          ? 0
          : displayWeight(points[key], activePoints),
      value: values[key],
      unit: "PERCENT" as const,
      status: score === null ? null : statusFromScore(score),
    }
  })

  const scoreValue =
    activePoints === 0
      ? null
      : Math.round(
          DIMENSION_ORDER.reduce((sum, key) => {
            const dimensionScore = scores[key]
            if (dimensionScore === null) return sum
            return sum + dimensionScore * points[key]
          }, 0) / activePoints,
        )

  const missingData: MissingDataCode[] = []
  if (incomeCents === 0) missingData.push("INCOME")
  if (recurringIncomeCents === 0) missingData.push("RECURRING_INCOME")
  if (limits.items.length === 0) missingData.push("LIMITS")
  if (assessedGoals.length === 0) missingData.push("GOALS")

  const future = projectFutureInstallments(input.entries, periodKeyValue)
  const insights: FinancialHealthReport["insights"] = []

  if (incomeCents === 0) {
    pushInsight(
      insights,
      "NO_INCOME",
      "warning",
      "Não há receitas lançadas neste mês.",
    )
  }

  if (balanceCents < 0) {
    pushInsight(
      insights,
      "NEGATIVE_BALANCE",
      "critical",
      `As despesas superam as receitas em ${formatBrlFromCents(Math.abs(balanceCents))}.`,
    )
  }

  if (
    incomeCents > 0 &&
    balanceCents >= 0 &&
    savingsRate !== null &&
    below(balanceCents, incomeCents, LOW_SAVINGS_RATE)
  ) {
    pushInsight(
      insights,
      "LOW_SAVINGS_RATE",
      "warning",
      `O saldo do mês está em ${percentLabel(savingsRate)} da receita, abaixo de 10%.`,
    )
  }

  if (installmentStatus === "CRITICO" && installmentRatio !== null) {
    pushInsight(
      insights,
      "HIGH_INSTALLMENT_RATIO",
      "critical",
      `As parcelas já consomem ${percentLabel(installmentRatio)} da renda.`,
    )
  } else if (installmentStatus === "ATENCAO" && installmentRatio !== null) {
    pushInsight(
      insights,
      "INSTALLMENT_RATIO_WARNING",
      "warning",
      `As parcelas já consomem ${percentLabel(installmentRatio)} da renda.`,
    )
  }

  if (
    recurringIncomeCents > 0 &&
    exceeds(committedCents, recurringIncomeCents, COMMITMENT_HEALTHY_MAX)
  ) {
    const ratio = committedCents / recurringIncomeCents
    pushInsight(
      insights,
      "HIGH_COMMITMENT",
      atLeast(committedCents, recurringIncomeCents, COMMITMENT_CRITICAL_MIN)
        ? "critical"
        : "warning",
      `Contas fixas, assinaturas e parcelas consomem ${percentLabel(ratio)} da receita recorrente.`,
    )
  }

  for (const item of limits.items) {
    if (item.status === "EXCEEDED") {
      pushInsight(
        insights,
        "LIMIT_EXCEEDED",
        "critical",
        `O limite de ${item.name} foi ultrapassado: ${formatBrlFromCents(item.spentCents)} de ${formatBrlFromCents(item.limitCents)}.`,
        [item.categoryId],
      )
    } else if (item.status === "WARNING") {
      pushInsight(
        insights,
        "LIMIT_WARNING",
        "warning",
        `O limite de ${item.name} já consumiu ${percentLabel(item.usageRatio)} do teto.`,
        [item.categoryId],
      )
    }
  }

  for (const goal of assessedGoals) {
    if (goal.item.status !== "ATRASADA") continue
    pushInsight(
      insights,
      "GOAL_BEHIND",
      "warning",
      `A meta ${goal.item.name} está atrasada em relação ao prazo.`,
      [goal.item.id],
    )
  }

  insights.sort((left, right) => {
    const bySeverity =
      SEVERITY_ORDER[left.severity] - SEVERITY_ORDER[right.severity]
    if (bySeverity !== 0) return bySeverity
    const byCode = left.code.localeCompare(right.code)
    if (byCode !== 0) return byCode
    return (left.refs[0] ?? "").localeCompare(right.refs[0] ?? "")
  })

  return {
    meta: {
      version: FINANCIAL_HEALTH_VERSION,
      generatedAt: input.generatedAt,
      currency: FINANCIAL_HEALTH_CURRENCY,
      timezone: FINANCIAL_HEALTH_TIMEZONE,
      missingData,
    },
    period: {
      start: input.period.start,
      end: input.period.end,
      referenceDate: input.period.referenceDate,
      daysElapsed: input.period.daysElapsed,
      daysTotal: input.period.daysTotal,
    },
    score: {
      value: scoreValue,
      status: scoreValue === null ? "SEM_DADOS" : statusFromScore(scoreValue),
    },
    dimensions,
    summary: {
      income: {
        total: centsToReais(incomeCents),
        recurring: centsToReais(recurringIncomeCents),
        oneTime: centsToReais(oneTimeIncomeCents),
      },
      expenses: {
        total: centsToReais(totalExpenseCents),
        byType: {
          FIXED: centsToReais(expenseCents.FIXED),
          VARIABLE: centsToReais(expenseCents.VARIABLE),
          SUBSCRIPTION: centsToReais(expenseCents.SUBSCRIPTION),
          INSTALLMENT: centsToReais(expenseCents.INSTALLMENT),
        },
      },
      balance: centsToReais(balanceCents),
      savingsRate,
    },
    commitments: {
      committedMonthly: centsToReais(committedCents),
      committedRatio,
      installmentMonthly: centsToReais(expenseCents.INSTALLMENT),
      installmentRatio,
      installmentStatus,
      futureInstallments: {
        monthlyAmount: centsToReais(future.monthlyCents),
        remainingTotal: centsToReais(future.remainingCents),
        lastInstallmentPeriod: future.lastPeriod,
      },
    },
    limits: {
      items: limits.items.map((item) => ({
        categoryId: item.categoryId,
        name: item.name,
        limit: item.limit,
        spent: item.spent,
        usageRatio: item.usageRatio,
        status: item.status,
      })),
      withinLimitRatio: limits.withinLimitRatio,
    },
    goals: {
      items: assessedGoals.map((goal) => goal.item),
    },
    insights,
  }
}
