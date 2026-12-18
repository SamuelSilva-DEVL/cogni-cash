import React, { useState } from "react"
import { useRouter } from "next/router"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/src/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/src/components/ui/select"
import { Progress } from "@/src/components/ui/progress"
import { Button } from "@/src/components/ui/button"
import { GoalFormDialog } from "@/src/components/goals/GoalFormDialog"
import { GoalDeleteDialog } from "@/src/components/goals/GoalDeleteDialog"
import { GoalContributionDialog } from "@/src/components/goals/GoalContributionDialog"
import { useGoalById } from "@/src/hooks/use-goals"
import { Skeleton } from "@/src/components/ui/skeleton"
import {
  formatCurrency,
  calculatePercentage,
  getDaysRemaining,
  formatDate,
} from "@/src/lib/utils"
import {
  ArrowLeft,
  Calendar,
  Clock,
  TrendingUp,
  AlertCircle,
  Target,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react"
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts"
import { cn } from "@/src/lib/utils"

const CHART_BORDER = "oklch(var(--border))"
const CHART_MUTED = "oklch(var(--muted-foreground))"
const CHART_EMERALD = "oklch(0.596 0.145 163)"

export default function GoalDetailPage() {
  const router = useRouter()
  const { id } = router.query
  const goalId = typeof id === "string" ? id : undefined
  const { data: goal, isPending, isError } = useGoalById(goalId)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [isContributionOpen, setIsContributionOpen] = useState(false)
  const [selectedYear, setSelectedYear] = useState<number | null>(null)

  if (!router.isReady || !goalId || isPending) {
    return (
      <div className="space-y-8">
        <Skeleton className="h-10 w-32" />
        <Skeleton className="h-48 w-full" />
      </div>
    )
  }

  if (isError || !goal) {
    return (
      <div className="space-y-4 py-12 text-center">
        <p className="text-muted-foreground">Meta não encontrada.</p>
        <Link href="/goals">
          <Button variant="outline">Voltar para metas</Button>
        </Link>
      </div>
    )
  }

  const progress = calculatePercentage(goal.currentValue, goal.totalValue)
  const daysRemaining = getDaysRemaining(goal.deadlineDate)
  const isAtRisk = daysRemaining < 60 && progress < 70
  const isCompleted = progress >= 100
  const remaining = goal.totalValue - goal.currentValue

  const history = goal.history ?? []
  const years = [...new Set(history.map((point) => point.year))].sort(
    (left, right) => left - right,
  )
  const year =
    selectedYear !== null && years.includes(selectedYear)
      ? selectedYear
      : years[years.length - 1]
  const progressHistory =
    year === undefined ? [] : history.filter((point) => point.year === year)

  return (
    <div className="space-y-8">
        <div>
          <Button asChild variant="ghost" className="mb-4 gap-2 px-0 hover:bg-transparent">
            <Link href="/goals">
              <ArrowLeft className="h-4 w-4" />
              Voltar
            </Link>
          </Button>

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-6">
              <span className="text-6xl shrink-0" aria-hidden="true">
                {goal.icon}
              </span>
              <div>
                <h1 className="mb-2 text-[1.875rem] font-bold leading-[1.2] text-foreground">
                  {goal.name}
                </h1>
                <p className="text-sm text-muted-foreground">
                  Acompanhe o progresso desta meta no seu ritmo.
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                className="gap-2"
                onClick={() => setIsContributionOpen(true)}
              >
                <Plus className="h-4 w-4" />
                Adicionar valor
              </Button>
              <Button
                variant="outline"
                className="gap-2"
                onClick={() => setIsFormOpen(true)}
              >
                <Pencil className="h-4 w-4" />
                Editar
              </Button>
              <Button
                variant="outline"
                className="gap-2"
                onClick={() => setIsDeleteOpen(true)}
              >
                <Trash2 className="h-4 w-4" />
                Excluir
              </Button>
            </div>
          </div>
        </div>

        {(isAtRisk || isCompleted) && (
          <div
            className={cn(
              "p-4 rounded-lg border flex items-center gap-3",
              isCompleted
                ? "border-brand/30 bg-brand-soft"
                : "border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40",
            )}
            role="status"
          >
            {isCompleted ? (
              <>
                <TrendingUp className="h-5 w-5 shrink-0 text-brand" />
                <div>
                  <p className="font-semibold text-foreground">
                    Meta alcançada
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Você chegou ao objetivo — parabéns pelo compromisso.
                  </p>
                </div>
              </>
            ) : (
              <>
                <AlertCircle className="h-5 w-5 text-amber-600 shrink-0" />
                <div>
                  <p className="font-semibold text-amber-900">
                    Meta precisa de atenção
                  </p>
                  <p className="text-sm text-amber-800">
                    O prazo está próximo; vamos ajustar o plano juntos.
                  </p>
                </div>
              </>
            )}
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center gap-3 mb-2">
                <Target className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <p className="text-sm text-muted-foreground">Valor total</p>
              </div>
              <p className="font-mono text-2xl font-semibold tabular-nums">
                {formatCurrency(goal.totalValue)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center gap-3 mb-2">
                <TrendingUp className="h-4 w-4 text-brand" aria-hidden="true" />
                <p className="text-sm text-muted-foreground">Valor atual</p>
              </div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-brand">
                {formatCurrency(goal.currentValue)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center gap-3 mb-2">
                <Clock className="h-4 w-4 text-blue-700" aria-hidden="true" />
                <p className="text-sm text-muted-foreground">Dias restantes</p>
              </div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-blue-700">
                {daysRemaining > 0 ? daysRemaining : 0}
              </p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Progresso da meta</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="font-mono text-4xl font-semibold tabular-nums">
                  {progress}%
                </span>
                <div className="text-right">
                  <p className="text-sm text-muted-foreground">Faltam</p>
                  <p className="text-xl font-semibold tabular-nums font-mono text-foreground">
                    {formatCurrency(remaining)}
                  </p>
                </div>
              </div>
              <Progress value={progress} className="h-4" />
            </div>

            <div className="grid grid-cols-2 gap-4 pt-4 border-t">
              <div>
                <p className="mb-1 flex items-center gap-2 text-sm text-muted-foreground">
                  <Calendar className="h-4 w-4" aria-hidden="true" />
                  Data de início
                </p>
                <p className="font-semibold">{formatDate(goal.createdAt)}</p>
              </div>
              <div>
                <p className="mb-1 flex items-center gap-2 text-sm text-muted-foreground">
                  <Calendar className="h-4 w-4" aria-hidden="true" />
                  Data limite
                </p>
                <p className="font-semibold">{formatDate(goal.deadlineDate)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>Histórico de progresso</CardTitle>
            {years.length > 0 && year !== undefined && (
              <Select
                value={String(year)}
                onValueChange={(value) => setSelectedYear(Number(value))}
              >
                <SelectTrigger className="w-[100px]" aria-label="Ano do histórico">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {years.map((item) => (
                    <SelectItem key={item} value={String(item)}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </CardHeader>
          <CardContent>
            {progressHistory.length === 0 ? (
              <p className="py-12 text-center text-sm text-muted-foreground">
                Ainda não há aportes nesta meta. Adicione um valor para ver a evolução mês a mês.
              </p>
            ) : (
              <>
                <div
                  role="img"
                  aria-label={`Gráfico de evolução da meta ${goal.name}`}
                >
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={progressHistory}>
                      <CartesianGrid strokeDasharray="3 3" stroke={CHART_BORDER} />
                      <XAxis dataKey="month" stroke={CHART_MUTED} />
                      <YAxis stroke={CHART_MUTED} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "oklch(var(--popover))",
                          color: "oklch(var(--popover-foreground))",
                          border: `1px solid ${CHART_BORDER}`,
                          borderRadius: "0.625rem",
                        }}
                        formatter={(value: number) => formatCurrency(value)}
                      />
                      <Line
                        type="monotone"
                        dataKey="value"
                        stroke={CHART_EMERALD}
                        strokeWidth={3}
                        dot={{ fill: CHART_EMERALD, r: 5 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <table className="sr-only">
                  <caption>
                    Evolução mensal da meta{year !== undefined ? ` em ${year}` : ""}
                  </caption>
                  <thead>
                    <tr>
                      <th>Mês</th>
                      <th>Valor acumulado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {progressHistory.map((row) => (
                      <tr key={row.date}>
                        <td>{row.month}</td>
                        <td>{formatCurrency(row.value)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </CardContent>
        </Card>

        <GoalContributionDialog
          open={isContributionOpen}
          onOpenChange={setIsContributionOpen}
          goal={goal}
        />
        <GoalFormDialog
          open={isFormOpen}
          onOpenChange={setIsFormOpen}
          goal={goal}
          mode="edit"
        />
        <GoalDeleteDialog
          open={isDeleteOpen}
          onOpenChange={setIsDeleteOpen}
          goal={goal}
          onDeleted={() => router.push("/goals")}
        />
    </div>
  )
}
