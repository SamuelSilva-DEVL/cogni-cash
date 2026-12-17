import React, { useMemo, useState } from "react"
import { ColumnDef, SortingState } from "@tanstack/react-table"
import { PageHeader } from "@/src/components/PageHeader"
import { Button } from "@/src/components/ui/button"
import { DataTable } from "@/src/components/ui/data-table"
import { deleteTransactionColumn } from "@/src/components/registrations/DeleteTransactionButton"
import { SubscriptionFormDialog } from "@/src/components/registrations/SubscriptionFormDialog"
import {
  EMPTY_TRANSACTION_FILTERS,
  toTransactionQueryFilters,
  TransactionFilters,
  TransactionFilterValues,
} from "@/src/components/registrations/TransactionFilters"
import { ListPagination, useListPagination } from "@/src/components/list-pagination"
import { useSubscriptions } from "@/src/hooks/use-transactions"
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
    accessorKey: "date",
    header: "Data",
    enableSorting: true,
    cell: ({ getValue }) => formatDate(getValue<string>()),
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
  deleteTransactionColumn<Subscription>(
    (subscription) => subscription.description,
    onEdit,
  ),
  ]
}

export default function SubscriptionsPage() {
  const { page, pageSize, setPage, changePageSize } = useListPagination()
  const [filters, setFilters] = useState<TransactionFilterValues>(
    EMPTY_TRANSACTION_FILTERS,
  )
  const queryFilters = useMemo(
    () => toTransactionQueryFilters(filters),
    [filters],
  )
  const { data, isLoading } = useSubscriptions(page, pageSize, queryFilters)
  const subscriptions = data?.subscriptions ?? []

  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingSubscription, setEditingSubscription] = useState<Subscription | null>(null)
  const columns = useMemo(() => buildColumns(setEditingSubscription), [])
  const [sorting, setSorting] = useState<SortingState>([])

  function handleFiltersChange(next: TransactionFilterValues) {
    setFilters(next)
    setPage(1)
  }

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
          onChange={handleFiltersChange}
        />

        <DataTable
          columns={columns}
          data={subscriptions}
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
