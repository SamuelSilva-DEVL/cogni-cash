import React, { useMemo, useState } from "react"
import { ColumnDef, ColumnFiltersState, SortingState } from "@tanstack/react-table"
import { PageHeader } from "@/src/components/PageHeader"
import { Button } from "@/src/components/ui/button"
import { DataTable } from "@/src/components/ui/data-table"
import { deleteTransactionColumn } from "@/src/components/registrations/DeleteTransactionButton"
import { SubscriptionFormDialog } from "@/src/components/registrations/SubscriptionFormDialog"
import {
  EMPTY_TRANSACTION_FILTERS,
  TransactionFilters,
  TransactionFilterValues,
} from "@/src/components/registrations/TransactionFilters"
import { ListPagination, useListPagination } from "@/src/components/list-pagination"
import { useSubscriptions } from "@/src/hooks/use-transactions"
import { parseCurrencyInput } from "@/src/lib/currency"
import { formatCurrency, formatDate } from "@/src/lib/utils"
import { CATEGORY_LABELS } from "@/src/lib/mockData"
import { Subscription } from "@/src/types"
import { Plus } from "lucide-react"

function buildColumns(
  onEdit: (subscription: Subscription) => void,
): ColumnDef<Subscription>[] {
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
    accessorKey: "date",
    header: "Data",
    filterFn: "dateRange" as never,
    enableSorting: true,
    cell: ({ getValue }) => formatDate(getValue<string>()),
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
  deleteTransactionColumn<Subscription>(
    (subscription) => subscription.description,
    onEdit,
  ),
  ]
}

function toColumnFilters(filters: TransactionFilterValues): ColumnFiltersState {
  const next: ColumnFiltersState = []
  if (filters.search) next.push({ id: "description", value: filters.search })
  if (filters.category) next.push({ id: "category", value: filters.category })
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

export default function SubscriptionsPage() {
  const { page, pageSize, setPage, changePageSize } = useListPagination()
  const { data, isLoading } = useSubscriptions(page, pageSize)
  const subscriptions = data?.subscriptions ?? []

  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingSubscription, setEditingSubscription] = useState<Subscription | null>(null)
  const columns = useMemo(() => buildColumns(setEditingSubscription), [])
  const [filters, setFilters] = useState<TransactionFilterValues>(
    EMPTY_TRANSACTION_FILTERS,
  )
  const [sorting, setSorting] = useState<SortingState>([])

  const columnFilters = useMemo(() => toColumnFilters(filters), [filters])

  return (
    <>
      <div className="space-y-6">
        <PageHeader
          title="Assinaturas"
          description="Registre o que se repete todo mês, separado das despesas do dia a dia."
        >
          <Button className="gap-2" onClick={() => setIsDialogOpen(true)}>
            <Plus className="h-4 w-4" />
            Nova assinatura
          </Button>
        </PageHeader>

        <TransactionFilters
          variant="subscription"
          value={filters}
          onChange={setFilters}
        />

        <DataTable
          columns={columns}
          data={subscriptions}
          columnFilters={columnFilters}
          onColumnFiltersChange={() => undefined}
          sorting={sorting}
          onSortingChange={setSorting}
          isLoading={isLoading}
          emptyLabel="Nenhuma assinatura com esses filtros."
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

      <SubscriptionFormDialog open={isDialogOpen} onOpenChange={setIsDialogOpen} />
      <SubscriptionFormDialog
        open={editingSubscription != null}
        onOpenChange={(open) => {
          if (!open) setEditingSubscription(null)
        }}
        mode="edit"
        subscription={editingSubscription ?? undefined}
      />
    </>
  )
}
