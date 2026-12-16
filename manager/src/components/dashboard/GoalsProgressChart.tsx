import React from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/src/components/ui/card"
import { Skeleton } from "@/src/components/ui/skeleton"
import { useGoals } from "@/src/hooks/use-goals"
import { calculatePercentage } from "@/src/lib/utils"
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts"

export const GoalsProgressChart = () => {
  const { data: goals = [], isLoading } = useGoals()

  const chartData = goals
    .filter((g) => g.active)
    .map((goal) => ({
      name:
        goal.name.length > 15 ? goal.name.substring(0, 15) + "..." : goal.name,
      progress: calculatePercentage(goal.currentValue, goal.totalValue),
      icon: goal.icon,
    }))
    .slice(0, 5)

  const getBarColor = (progress: number) => {
    if (progress >= 80) return "#10b981"
    if (progress >= 50) return "#3b82f6"
    if (progress >= 30) return "#f59e0b"
    return "#ef4444"
  }

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-44" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[300px] w-full" />
        </CardContent>
      </Card>
    )
  }

  if (chartData.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Progresso das Metas</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-12">
            Crie metas para visualizar o progresso aqui.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="animate-fade-in animate-delay-300">
      <CardHeader>
        <CardTitle className="text-lg">Progresso das Metas</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="oklch(var(--border))" />
            <XAxis dataKey="name" tick={{ fontSize: 12, fill: "oklch(var(--muted-foreground))" }} stroke="oklch(var(--muted-foreground))" />
            <YAxis
              tick={{ fontSize: 12, fill: "oklch(var(--muted-foreground))" }}
              stroke="oklch(var(--muted-foreground))"
              label={{
                value: "Progresso (%)",
                angle: -90,
                position: "insideLeft",
              }}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "oklch(var(--popover))",
                color: "oklch(var(--popover-foreground))",
                border: "1px solid oklch(var(--border))",
                borderRadius: "0.625rem",
              }}
              formatter={(value: number) => [`${value}%`, "Progresso"]}
            />
            <Bar dataKey="progress" radius={[8, 8, 0, 0]}>
              {chartData.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={getBarColor(entry.progress)}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  )
}
