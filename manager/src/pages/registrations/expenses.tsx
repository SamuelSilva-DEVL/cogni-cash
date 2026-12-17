import React, { useMemo, useState } from "react"
import { ColumnDef, SortingState } from "@tanstack/react-table"
import { PageHeader } from "@/src/components/PageHeader"
import { Button } from "@/src/components/ui/button"
import { DataTable } from "@/src/components/ui/data-table"
import { deleteTransactionColumn } from "@/src/components/registrations/DeleteTransactionButton"
import { ExpenseFormDialog } from "@/src/components/registrations/ExpenseFormDialog"
import {
  EMPTY_TRANSACTION_FILTERS,
  toTransactionQueryFilters,
  TransactionFilters,
  TransactionFilterValues,
} from "@/src/components/registrations/TransactionFilters"
import { ListPagination, useListPagination } from "@/src/components/list-pagination"
import { useExpenses } from "@/src/hooks/use-transactions"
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
    cell: ({ getValue }) => (
      <span className="font-medium">{getValue<string>()}</span>
    ),
  },
  {
    accessorKey: "category",
    header: "Categoria",
    cell: ({ getValue }) => CATEGORY_LABELS[getValue<string>()] ?? getValue<string>(),
  },
  {
    accessorKey: "type",
    header: "Tipo",
    cell: ({ getValue }) => TYPE_LABELS[getValue<Expense["type"]>()] ?? getValue<string>(),
  },
  {
    accessorKey: "date",
    header: "Data",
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

export default function ExpensesPage() {
  const { page, pageSize, setPage, changePageSize } = useListPagination()
  const [filters, setFilters] = useState<TransactionFilterValues>(
    EMPTY_TRANSACTION_FILTERS,
  )
  const queryFilters = useMemo(() => toTransactionQueryFilters(filters), [filters])
  const { data, isLoading } = useExpenses(page, pageSize, queryFilters)
  const expenses = data?.expenses ?? []

  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null)
  const columns = useMemo(() => buildColumns(setEditingExpense), [])
  const [sorting, setSorting] = useState<SortingState>([])

  function handleFiltersChange(next: TransactionFilterValues) {
    setFilters(next)
    setPage(1)
  }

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
          onChange={handleFiltersChange}
        />

        <DataTable
          columns={columns}
          data={expenses}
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
