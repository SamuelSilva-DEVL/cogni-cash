import React, { useMemo, useState } from "react"
import { PageHeader } from "@/src/components/PageHeader"
import { FinancialHealthCard } from "@/src/components/dashboard/FinancialHealthCard"
import { SummaryCards } from "@/src/components/dashboard/SummaryCards"
import { InstallmentsChart } from "@/src/components/dashboard/InstallmentsChart"
import { VariableExpensesChart } from "@/src/components/dashboard/VariableExpensesChart"
import { GoalsGrid } from "@/src/components/dashboard/GoalsGrid"
import { ExpenseCategoriesTable } from "@/src/components/dashboard/ExpenseCategoriesTable"
import {
  DateRangePicker,
  type DateRange,
} from "@/src/components/ui/date-range-picker"
import { Button } from "@/src/components/ui/button"
import { toDashboardDateFilter } from "@/src/lib/dashboard-dates"

export default function DashboardPage() {
  const [range, setRange] = useState<DateRange | null>(null)
  const dates = useMemo(() => toDashboardDateFilter(range), [range])

  return (
    <div className="space-y-8">
      <PageHeader
        title="Dashboard financeiro"
        description="Registre movimentações e acompanhe o progresso com calma."
      >
        <div className="flex items-center gap-2">
          <DateRangePicker
            value={range}
            onChange={setRange}
            placeholder="Selecionar datas"
            label="Período"
          />
          {range ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => setRange(null)}
            >
              Limpar
            </Button>
          ) : null}
        </div>
      </PageHeader>

      <SummaryCards dates={dates} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <VariableExpensesChart dates={dates} />
        <InstallmentsChart dates={dates} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <FinancialHealthCard dates={dates} />
        <ExpenseCategoriesTable dates={dates} />
      </div>

      <GoalsGrid />
    </div>
  )
}
