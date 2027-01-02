import React, { useState } from "react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/src/components/ui/card"
import { Skeleton } from "@/src/components/ui/skeleton"
import { useFinancialHealth } from "@/src/hooks/use-financial-health"
import {
  dashboardHealthPeriod,
  dashboardHealthSpansMonths,
} from "@/src/lib/dashboard-dates"
import type {
  DashboardDateFilter,
  FinancialHealthDimensionKey,
  FinancialHealthReport,
  FinancialHealthStatus,
} from "@/src/api/types"
import {
  Activity,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  HelpCircle,
} from "lucide-react"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/src/components/ui/tooltip"
import { cn } from "@/src/lib/utils"

const DIMENSION_HELP: Record<FinancialHealthDimensionKey, string> = {
  SAVINGS:
    "Saldo do mês em relação à receita: (receitas − despesas) / receitas. A nota chega a 100 quando sobra 20% ou mais.",
  COMMITMENT:
    "Parcela da receita recorrente já comprometida com contas fixas, assinaturas e parcelas.",
  LIMITS: "Percentual de limites de categoria que ainda não foram ultrapassados.",
  GOALS: "O quanto o progresso real acompanha o ritmo esperado até o prazo.",
}

const SEVERITY_RANK = {
  critical: 0,
  warning: 1,
  info: 2,
} as const

const STATUS_CONFIG: Record<
  FinancialHealthStatus,
  {
    color: string
    bg: string
    border: string
    bar: string
    icon: typeof TrendingUp
    label: string
    description: string
  }
> = {
  SAUDAVEL: {
    color: "text-emerald-700 dark:text-emerald-300",
    bg: "bg-emerald-50 dark:bg-emerald-950/50",
    border: "border-emerald-200 dark:border-emerald-800",
    bar: "bg-emerald-500",
    icon: TrendingUp,
    label: "Saudável",
    description: "Suas finanças estão em ótimo estado!",
  },
  ESTAVEL: {
    color: "text-blue-700 dark:text-blue-300",
    bg: "bg-blue-50 dark:bg-blue-950/50",
    border: "border-blue-200 dark:border-blue-800",
    bar: "bg-blue-500",
    icon: Activity,
    label: "Estável",
    description: "Você está no caminho certo.",
  },
  ATENCAO: {
    color: "text-amber-700 dark:text-amber-300",
    bg: "bg-amber-50 dark:bg-amber-950/50",
    border: "border-amber-200 dark:border-amber-800",
    bar: "bg-amber-500",
    icon: AlertCircle,
    label: "Atenção",
    description: "Algumas áreas merecem um olhar — vamos ajustar juntos.",
  },
  CRITICO: {
    color: "text-red-700 dark:text-red-300",
    bg: "bg-red-50 dark:bg-red-950/50",
    border: "border-red-200 dark:border-red-800",
    bar: "bg-red-500",
    icon: TrendingDown,
    label: "Crítico",
    description: "Vamos revisar juntos onde ajustar, passo a passo.",
  },
  SEM_DADOS: {
    color: "text-muted-foreground",
    bg: "bg-muted",
    border: "border-border",
    bar: "bg-muted-foreground/40",
    icon: HelpCircle,
    label: "Sem dados",
    description: "Ainda não há dados suficientes para calcular a saúde deste mês.",
  },
}

function MetricLabel({
  label,
  help,
}: {
  label: string
  help: string
}) {
  const [open, setOpen] = useState(false)

  return (
    <p className="flex min-w-0 items-start gap-1 text-xs text-muted-foreground">
      <span className="leading-snug">{label}</span>
      <Tooltip open={open} onOpenChange={setOpen}>
        <TooltipTrigger asChild>
          <button
            type="button"
            className="inline-flex rounded-sm text-muted-foreground hover:text-foreground"
            aria-label={`Sobre ${label}`}
            onClick={() => setOpen((current) => !current)}
          >
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-64 leading-relaxed">
          {help}
        </TooltipContent>
      </Tooltip>
    </p>
  )
}

function dimensionBarClass(status: FinancialHealthReport["dimensions"][number]["status"]) {
  if (status === "SAUDAVEL") return "bg-emerald-500"
  if (status === "ESTAVEL") return "bg-blue-500"
  if (status === "ATENCAO") return "bg-amber-500"
  if (status === "CRITICO") return "bg-red-500"
  return "bg-muted-foreground/30"
}

function insightClass(severity: FinancialHealthReport["insights"][number]["severity"]) {
  if (severity === "critical") return "bg-red-500"
  if (severity === "warning") return "bg-amber-500"
  return "bg-blue-500"
}

function topInsights(insights: FinancialHealthReport["insights"]) {
  return [...insights]
    .sort(
      (left, right) =>
        SEVERITY_RANK[left.severity] - SEVERITY_RANK[right.severity],
    )
    .slice(0, 3)
}

export const FinancialHealthCard = ({
  dates = {},
}: {
  dates?: DashboardDateFilter
}) => {
  const spansMonths = dashboardHealthSpansMonths(dates)
  const { data: report, isLoading, isError, refetch } = useFinancialHealth(
    dashboardHealthPeriod(dates),
    !spansMonths,
  )
  const [showFormula, setShowFormula] = useState(false)

  if (spansMonths) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Saúde Financeira</CardTitle>
          <CardDescription>
            A saúde financeira é calculada por mês. Selecione um intervalo
            dentro do mesmo mês para ver a nota.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  if (isLoading || (!report && !isError)) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-56 mt-2" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <div className="grid grid-cols-2 gap-3">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        </CardContent>
      </Card>
    )
  }

  if (isError || !report) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Saúde Financeira</CardTitle>
          <CardDescription>
            Não foi possível carregar a saúde financeira.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <button
            type="button"
            onClick={() => refetch()}
            className="text-xs font-medium text-brand hover:underline"
          >
            Tentar novamente
          </button>
        </CardContent>
      </Card>
    )
  }

  const config = STATUS_CONFIG[report.score.status]
  const StatusIcon = config.icon
  const scoreLabel = report.score.value ?? "—"
  const insights = topInsights(report.insights)

  return (
    <Card className={cn("border-2", config.border)}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg">Saúde Financeira</CardTitle>
            <CardDescription>{config.description}</CardDescription>
          </div>
          <div className={cn("p-3 rounded-full", config.bg)}>
            <StatusIcon className={cn("h-6 w-6", config.color)} />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <div className="flex items-center justify-between mb-2">
                <span className="text-3xl font-bold tabular-nums">{scoreLabel}</span>
                <span
                  className={cn(
                    "text-sm font-semibold px-3 py-1 rounded-full",
                    config.bg,
                    config.color,
                  )}
                >
                  {config.label}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-muted">
                <div
                  className={cn(
                    "max-w-full h-2 rounded-full transition-all duration-500",
                    config.bar,
                  )}
                  style={{ width: `${report.score.value ?? 0}%` }}
                  role="progressbar"
                  aria-valuenow={report.score.value ?? undefined}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuetext={
                    report.score.value === null ? "Sem dados" : undefined
                  }
                  aria-label="Pontuação de saúde financeira"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowFormula(!showFormula)}
                className="mt-2 text-xs font-medium text-brand hover:underline"
              >
                {showFormula ? "Ocultar cálculo" : "Como calculamos?"}
              </button>
              {showFormula && (
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  A nota junta o saldo do mês (35%), o comprometimento da renda
                  recorrente (25%), os limites (20%) e as metas (20%). Se uma
                  dimensão não tem dados, o peso dela se reparte entre as outras.
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-t pt-4">
            {report.dimensions.map((dimension) => (
              <div key={dimension.key} className="min-w-0">
                <div className="mb-1 flex items-start justify-between gap-2">
                  <MetricLabel
                    label={dimension.label}
                    help={DIMENSION_HELP[dimension.key]}
                  />
                  <span className="shrink-0 font-mono text-sm font-semibold tabular-nums">
                    {dimension.score === null ? "Sem dados" : dimension.score}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-muted">
                  <div
                    className={cn(
                      "h-1.5 max-w-full rounded-full",
                      dimensionBarClass(dimension.status),
                    )}
                    style={{ width: `${dimension.score ?? 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {insights.length > 0 ? (
            <ul className="space-y-2 border-t pt-4">
              {insights.map((insight) => (
                <li
                  key={`${insight.code}-${insight.refs.join("-")}`}
                  className="flex items-start gap-2 text-sm"
                >
                  <span
                    className={cn(
                      "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                      insightClass(insight.severity),
                    )}
                    aria-hidden="true"
                  />
                  <span>{insight.message}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </CardContent>
    </Card>
  )
}
