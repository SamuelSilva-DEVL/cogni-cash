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
import { useInstallmentChart } from "@/src/hooks/use-installment-chart"
import type {
  DashboardDateFilter,
  InstallmentChartItem,
  InstallmentChartMonth,
} from "@/src/api/types"
import { formatCurrency } from "@/src/lib/utils"

const chartConfig = {
  total: {
    label: "Parcelas",
    color: "oklch(var(--chart-2))",
  },
} satisfies ChartConfig

function currentYearInSaoPaulo() {
  return Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
    }).format(new Date()),
  )
}

function installmentFraction(item: InstallmentChartItem) {
  return `${item.currentInstallment}/${item.installmentCount}`
}

function pointKey(point: Pick<InstallmentChartMonth, "year" | "month">) {
  return `${point.year}-${point.month}`
}

function InstallmentTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: Array<{ payload?: InstallmentChartMonth }>
  label?: string
}) {
  const point = payload?.[0]?.payload
  if (!active || !point) return null

  return (
    <div className="grid min-w-40 max-w-64 gap-1.5 rounded-lg border bg-background px-2.5 py-1.5 text-xs shadow-xl">
      <div className="font-medium">{label}</div>
      <div className="text-muted-foreground">
        {point.count} {point.count === 1 ? "parcela" : "parcelas"} ·{" "}
        {formatCurrency(point.total)}
      </div>
      {point.installments.length > 0 ? (
        <ul className="max-h-40 space-y-1 overflow-y-auto">
          {point.installments.map((item) => (
            <li
              key={item.seriesId}
              className="flex items-center justify-between gap-3"
            >
              <span className="truncate">
                {item.description}{" "}
                <span className="text-muted-foreground">
                  {installmentFraction(item)}
                </span>
              </span>
              <span className="font-mono font-medium tabular-nums">
                {formatCurrency(item.amount)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">Nenhuma parcela neste mês.</p>
      )}
    </div>
  )
}

export function InstallmentsChart({
  dates = {},
}: {
  dates?: DashboardDateFilter
}) {
  const [year, setYear] = useState(currentYearInSaoPaulo)
  const hasDateFilter = Boolean(dates.dateFrom || dates.dateTo)
  const { data, isLoading, isError } = useInstallmentChart(year, dates)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const points = data?.months ?? []
  const years = [...new Set([...(data?.years ?? []), year])].sort(
    (left, right) => left - right,
  )
  const selected = points.find((point) => pointKey(point) === selectedKey) ?? null
  const total = points.reduce((sum, point) => sum + point.total, 0)
  const count = points.reduce((sum, point) => sum + point.count, 0)
  const hasInstallments = count > 0

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="space-y-1.5">
          <CardTitle className="text-lg">Parcelas</CardTitle>
          <CardDescription>Valor das parcelas em cada mês</CardDescription>
        </div>
        {hasDateFilter ? null : (
          <Select
            value={String(year)}
            onValueChange={(value) => {
              setYear(Number(value))
              setSelectedKey(null)
            }}
          >
            <SelectTrigger className="w-[100px]" aria-label="Ano do gráfico">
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
        {isLoading ? (
          <Skeleton className="h-[280px] w-full" />
        ) : isError ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            Não foi possível carregar o gráfico.
          </p>
        ) : !hasInstallments ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            {hasDateFilter
              ? "Nenhuma parcela neste período."
              : "Nenhuma parcela neste ano."}
          </p>
        ) : (
          <>
            <ChartContainer config={chartConfig} className="aspect-auto h-[280px] w-full">
              <BarChart accessibilityLayer data={points}>
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="periodo"
                  tickLine={false}
                  tickMargin={10}
                  axisLine={false}
                  interval={0}
                  angle={-40}
                  textAnchor="end"
                  height={56}
                  tickFormatter={(value: string) =>
                    value.includes("/") ? value : value.slice(0, 3)
                  }
                />
                <ChartTooltip cursor={false} content={<InstallmentTooltip />} />
                <Bar
                  dataKey="total"
                  fill="var(--color-total)"
                  radius={8}
                  maxBarSize={56}
                  className="cursor-pointer"
                  onClick={(bar: {
                    year?: number
                    month?: number
                    payload?: { year?: number; month?: number }
                  }) => {
                    const yearValue = bar.payload?.year ?? bar.year
                    const month = bar.payload?.month ?? bar.month
                    if (typeof yearValue !== "number" || typeof month !== "number") {
                      return
                    }
                    const key = pointKey({ year: yearValue, month })
                    setSelectedKey((current) => (current === key ? null : key))
                  }}
                />
              </BarChart>
            </ChartContainer>
            {selected ? (
              <div className="mt-4 space-y-2">
                <p className="text-sm font-medium">
                  {selected.periodo}: {selected.count}{" "}
                  {selected.count === 1 ? "parcela" : "parcelas"} ·{" "}
                  {formatCurrency(selected.total)}
                </p>
                {selected.installments.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Nenhuma parcela neste mês.
                  </p>
                ) : (
                  <ul className="space-y-1 text-sm">
                    {selected.installments.map((item) => (
                      <li
                        key={item.seriesId}
                        className="flex items-center justify-between gap-3"
                      >
                        <span className="truncate">
                          {item.description}{" "}
                          <span className="text-muted-foreground">
                            {installmentFraction(item)}
                          </span>
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatCurrency(item.amount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">
                Toque em uma barra para ver as parcelas do mês.
              </p>
            )}
          </>
        )}
      </CardContent>
      <CardFooter className="flex-col items-start gap-2 text-sm">
        <div className="font-medium leading-none">
          {formatCurrency(total)} {hasDateFilter ? "no período" : "no ano"}
        </div>
        <div className="leading-none text-muted-foreground">
          {count} {count === 1 ? "parcela acumulada" : "parcelas acumuladas"}{" "}
          {hasDateFilter ? "no período" : "no ano"}
        </div>
      </CardFooter>
    </Card>
  )
}
