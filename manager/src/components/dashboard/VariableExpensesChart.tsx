import React, { useState } from "react"
import { Bar, BarChart, CartesianGrid, XAxis } from "recharts"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/src/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/src/components/ui/chart"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/src/components/ui/select"
import { Skeleton } from "@/src/components/ui/skeleton"
import { useMetricsChart } from "@/src/hooks/use-metrics-chart"
import type { DashboardDateFilter, MetricsChartRange } from "@/src/api/types"
import { formatCurrency } from "@/src/lib/utils"

const chartConfig = {
  total: {
    label: "Despesas variáveis",
    color: "oklch(var(--chart-2))",
  },
} satisfies ChartConfig

const DAY_BAR_MIN_WIDTH = 36
const SCROLL_POINT_THRESHOLD = 12

const rangeCopy: Record<MetricsChartRange, { label: string; description: string }> = {
  DAY: {
    label: "Dia",
    description: "Todos os dias da semana atual",
  },
  WEEK: {
    label: "Semana",
    description: "Semanas do mês, do dia 1 ao último dia",
  },
  MONTH: {
    label: "Mês",
    description: "Todos os meses do ano",
  },
}

function chartDescription(
  range: MetricsChartRange,
  dates: DashboardDateFilter,
) {
  if (range === "DAY" && (dates.dateFrom || dates.dateTo)) {
    return "Todos os dias do período selecionado"
  }
  return rangeCopy[range].description
}

export function VariableExpensesChart({
  dates = {},
}: {
  dates?: DashboardDateFilter
}) {
  const [range, setRange] = useState<MetricsChartRange>("MONTH")
  const { data, isLoading, isError } = useMetricsChart(range, dates)
  const points = data?.transactions ?? []
  const total = points.reduce((sum, point) => sum + Number(point.total), 0)
  const shouldScrollChart = points.length > SCROLL_POINT_THRESHOLD
  const chartWidth = shouldScrollChart
    ? points.length * DAY_BAR_MIN_WIDTH
    : undefined

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="space-y-1.5">
          <CardTitle className="text-lg">Despesas variáveis</CardTitle>
          <CardDescription>{chartDescription(range, dates)}</CardDescription>
        </div>
        <Select
          value={range}
          onValueChange={(value) => setRange(value as MetricsChartRange)}
        >
          <SelectTrigger className="w-[140px]" aria-label="Período do gráfico">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="DAY">Dia</SelectItem>
            <SelectItem value="WEEK">Semana</SelectItem>
            <SelectItem value="MONTH">Mês</SelectItem>
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-[280px] w-full" />
        ) : isError ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            Não foi possível carregar o gráfico.
          </p>
        ) : points.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            Nenhuma despesa variável neste período.
          </p>
        ) : (
          <div className={shouldScrollChart ? "overflow-x-auto" : undefined}>
            <ChartContainer
              config={chartConfig}
              className="aspect-auto h-[280px] w-full"
              style={chartWidth ? { minWidth: chartWidth } : undefined}
            >
              <BarChart accessibilityLayer data={points}>
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="periodo"
                  tickLine={false}
                  tickMargin={10}
                  axisLine={false}
                  interval={0}
                  angle={range === "MONTH" ? -40 : 0}
                  textAnchor={range === "MONTH" ? "end" : "middle"}
                  height={range === "MONTH" ? 56 : 30}
                />
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent formatter={formatCurrency} />}
                />
                <Bar dataKey="total" fill="var(--color-total)" radius={8} maxBarSize={56} />
              </BarChart>
            </ChartContainer>
          </div>
        )}
      </CardContent>
      <CardFooter className="flex-col items-start gap-2 text-sm">
        <div className="font-medium leading-none">
          {formatCurrency(total)} no período
        </div>
        <div className="leading-none text-muted-foreground">
          Soma das despesas variáveis em {rangeCopy[range].label.toLowerCase()}
        </div>
      </CardFooter>
    </Card>
  )
}
