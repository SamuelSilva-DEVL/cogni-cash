import React, { useMemo, useState } from "react"
import { ColumnDef, SortingState } from "@tanstack/react-table"
import { PageHeader } from "@/src/components/PageHeader"
import { Button } from "@/src/components/ui/button"
import { DataTable } from "@/src/components/ui/data-table"
import { deleteTransactionColumn } from "@/src/components/registrations/DeleteTransactionButton"
import { ReceiptFormDialog } from "@/src/components/registrations/ReceiptFormDialog"
import {
  EMPTY_TRANSACTION_FILTERS,
  toTransactionQueryFilters,
  TransactionFilters,
  TransactionFilterValues,
} from "@/src/components/registrations/TransactionFilters"
import { ListPagination, useListPagination } from "@/src/components/list-pagination"
import { useReceipts } from "@/src/hooks/use-transactions"
import { formatCurrency, formatDate } from "@/src/lib/utils"
import { Receipt } from "@/src/types"
import { Plus } from "lucide-react"

function buildColumns(onEdit: (receipt: Receipt) => void): ColumnDef<Receipt>[] {
  return [
  {
    accessorKey: "origin",
    header: "Origem",
    cell: ({ getValue }) => (
      <span className="font-medium">{getValue<string>()}</span>
    ),
  },
  {
    accessorKey: "recurrence",
    header: "Recorrência",
    cell: ({ getValue }) => (getValue<string>() === "mensal" ? "Mensal" : "Única"),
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
      <span className="font-mono font-semibold tabular-nums text-brand">
        {formatCurrency(getValue<number>())}
      </span>
    ),
  },
  deleteTransactionColumn<Receipt>((receipt) => receipt.origin, onEdit),
  ]
}

export default function ReceiptsPage() {
  const { page, pageSize, setPage, changePageSize } = useListPagination()
  const [filters, setFilters] = useState<TransactionFilterValues>(
    EMPTY_TRANSACTION_FILTERS,
  )
  const queryFilters = useMemo(() => toTransactionQueryFilters(filters), [filters])
  const { data, isLoading } = useReceipts(page, pageSize, queryFilters)
  const receipts = data?.receipts ?? []

  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingReceipt, setEditingReceipt] = useState<Receipt | null>(null)
  const columns = useMemo(() => buildColumns(setEditingReceipt), [])
  const [sorting, setSorting] = useState<SortingState>([])

  function handleFiltersChange(next: TransactionFilterValues) {
    setFilters(next)
    setPage(1)
  }

  return (
    <>
      <div className="space-y-6">
        <PageHeader
          title="Receitas"
          description="Registre entradas para manter o quadro completo."
        >
          <Button className="gap-2" onClick={() => setIsDialogOpen(true)}>
            <Plus className="h-4 w-4" />
            Nova receita
          </Button>
        </PageHeader>

        <TransactionFilters
          variant="receipt"
          value={filters}
          onChange={handleFiltersChange}
        />

        <DataTable
          columns={columns}
          data={receipts}
          sorting={sorting}
          onSortingChange={setSorting}
          isLoading={isLoading}
          emptyLabel="Nenhuma receita com esses filtros."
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

      <ReceiptFormDialog open={isDialogOpen} onOpenChange={setIsDialogOpen} />
      <ReceiptFormDialog
        open={editingReceipt != null}
        onOpenChange={(open) => {
          if (!open) setEditingReceipt(null)
        }}
        mode="edit"
        receipt={editingReceipt ?? undefined}
      />
    </>
  )
}
