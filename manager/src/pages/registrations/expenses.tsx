import React, { useMemo, useState } from "react"
import { ColumnDef, ColumnFiltersState, SortingState } from "@tanstack/react-table"
import { PageHeader } from "@/src/components/PageHeader"
import { Button } from "@/src/components/ui/button"
import { DataTable } from "@/src/components/ui/data-table"
import { deleteTransactionColumn } from "@/src/components/registrations/DeleteTransactionButton"
import { ExpenseFormDialog } from "@/src/components/registrations/ExpenseFormDialog"
import {
  EMPTY_TRANSACTION_FILTERS,
  TransactionFilters,
  TransactionFilterValues,
} from "@/src/components/registrations/TransactionFilters"
import { ListPagination, useListPagination } from "@/src/components/list-pagination"
import { useExpenses } from "@/src/hooks/use-transactions"
import { parseCurrencyInput } from "@/src/lib/currency"
import { formatCurrency, formatDate } from "@/src/lib/utils"
import { CATEGORY_LABELS } from "@/src/lib/mockData"
import { Expense } from "@/src/types"
import { Plus } from "lucide-react"

const TYPE_LABELS: Record<Expense["type"], string> = {
  fixo: "Fixa",
  variavel: "Variável",
  parcelado: "Parcelada",
}

function dashOrDate(value: string | null) {
  return value ? formatDate(value) : "-"
}

function dashOrCurrency(value: number | null) {
  return value != null ? formatCurrency(value) : "-"
}

function buildColumns(onEdit: (expense: Expense) => void): ColumnDef<Expense>[] {
  return [
  {
    accessorKey: "description",
    header: "Descrição",
    filterFn: "includesString",
    cell: ({ getValue }) => (
      <span className="font-medium">{getValue<string>()}</span>
    ),
  },
  {
    accessorKey: "category",
    header: "Categoria",
    filterFn: "equals",
    cell: ({ getValue }) => CATEGORY_LABELS[getValue<string>()] ?? getValue<string>(),
  },
  {
    accessorKey: "type",
    header: "Tipo",
    filterFn: "equals",
    cell: ({ getValue }) => TYPE_LABELS[getValue<Expense["type"]>()] ?? getValue<string>(),
  },
  {
    accessorKey: "date",
    header: "Data",
    filterFn: "dateRange" as never,
    enableSorting: true,
    cell: ({ getValue }) => formatDate(getValue<string>()),
  },
  {
    accessorKey: "installmentStartsAt",
    header: "Data início",
    enableSorting: false,
    cell: ({ getValue }) => dashOrDate(getValue<string | null>()),
  },
  {
    accessorKey: "installmentEndsAt",
    header: "Data final",
    enableSorting: false,
    cell: ({ getValue }) => dashOrDate(getValue<string | null>()),
  },
  {
    accessorKey: "installmentAmount",
    header: "Valor parcela",
    enableSorting: false,
    cell: ({ getValue }) => (
      <span className="font-mono tabular-nums">
        {dashOrCurrency(getValue<number | null>())}
      </span>
    ),
  },
  {
    accessorKey: "value",
    header: "Valor",
    filterFn: "inNumberRange",
    enableSorting: true,
    cell: ({ getValue }) => (
      <span className="font-mono font-semibold tabular-nums text-destructive">
        {formatCurrency(getValue<number>())}
      </span>
    ),
  },
  deleteTransactionColumn<Expense>((expense) => expense.description, onEdit),
  ]
}

function toColumnFilters(filters: TransactionFilterValues): ColumnFiltersState {
  const next: ColumnFiltersState = []
  if (filters.search) next.push({ id: "description", value: filters.search })
  if (filters.category) next.push({ id: "category", value: filters.category })
  if (filters.type) next.push({ id: "type", value: filters.type })
  if (filters.dateFrom || filters.dateTo) {
    next.push({ id: "date", value: [filters.dateFrom, filters.dateTo] })
  }
  if (filters.valueMin || filters.valueMax) {
    next.push({
      id: "value",
      value: [
        filters.valueMin ? parseCurrencyInput(filters.valueMin) : undefined,
        filters.valueMax ? parseCurrencyInput(filters.valueMax) : undefined,
      ],
    })
  }
  return next
}

export default function ExpensesPage() {
  const { page, pageSize, setPage, changePageSize } = useListPagination()
  const { data, isLoading } = useExpenses(page, pageSize)
  const expenses = data?.expenses ?? []

  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null)
  const columns = useMemo(() => buildColumns(setEditingExpense), [])
  const [filters, setFilters] = useState<TransactionFilterValues>(
    EMPTY_TRANSACTION_FILTERS,
  )
  const [sorting, setSorting] = useState<SortingState>([])

  const columnFilters = useMemo(() => toColumnFilters(filters), [filters])

  return (
    <>
      <div className="space-y-6">
        <PageHeader
          title="Despesas"
          description="Anote o gasto agora — seu futuro eu agradece."
        >
          <Button className="gap-2" onClick={() => setIsDialogOpen(true)}>
            <Plus className="h-4 w-4" />
            Nova despesa
          </Button>
        </PageHeader>

        <TransactionFilters
          variant="expense"
          value={filters}
          onChange={setFilters}
        />

        <DataTable
          columns={columns}
          data={expenses}
          columnFilters={columnFilters}
          onColumnFiltersChange={() => undefined}
          sorting={sorting}
          onSortingChange={setSorting}
          isLoading={isLoading}
          emptyLabel="Nenhuma despesa com esses filtros."
        />

        {data && (
          <ListPagination
            page={page}
            pageSize={pageSize}
            total={data.total}
            onPageChange={setPage}
            onPageSizeChange={changePageSize}
          />
        )}
      </div>

      <ExpenseFormDialog open={isDialogOpen} onOpenChange={setIsDialogOpen} />
      <ExpenseFormDialog
        open={editingExpense != null}
        onOpenChange={(open) => {
          if (!open) setEditingExpense(null)
        }}
        mode="edit"
        expense={editingExpense ?? undefined}
      />
    </>
  )
}
