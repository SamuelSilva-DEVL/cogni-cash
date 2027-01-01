import React, { useMemo } from "react"
import { ColumnDef } from "@tanstack/react-table"
import { DataTable } from "@/src/components/ui/data-table"
import { Badge } from "@/src/components/ui/badge"
import { ListPagination, useListPagination } from "@/src/components/list-pagination"
import { useRecentMoviments } from "@/src/hooks/use-recent-moviments"
import type { ApiRecentMoviment } from "@/src/api/types"
import { formatCurrency, formatDate } from "@/src/lib/utils"

const TYPE_LABELS: Record<ApiRecentMoviment["transactionType"], string> = {
  INCOME: "Receita",
  EXPENSE: "Despesa",
  SUBSCRIPTION: "Assinatura",
}

const TYPE_TONES: Record<
  ApiRecentMoviment["transactionType"],
  "brand" | "danger" | "info"
> = {
  INCOME: "brand",
  EXPENSE: "danger",
  SUBSCRIPTION: "info",
}

const EXPENSE_KIND_LABELS: Record<
  NonNullable<ApiRecentMoviment["expenseKind"]>,
  string
> = {
  FIXED: "Fixa",
  VARIABLE: "Variável",
  INSTALLMENT: "Parcelada",
}

function amountClass(type: ApiRecentMoviment["transactionType"]) {
  if (type === "INCOME") return "text-brand"
  if (type === "EXPENSE") return "text-destructive"
  return "text-foreground"
}

const columns: ColumnDef<ApiRecentMoviment>[] = [
  {
    accessorKey: "description",
    header: "Descrição",
    cell: ({ getValue }) => (
      <span className="font-medium">{getValue<string>()}</span>
    ),
  },
  {
    accessorKey: "transactionType",
    header: "Tipo",
    cell: ({ row }) => {
      const type = row.original.transactionType
      const kind = row.original.expenseKind
      return (
        <div className="flex items-center gap-2">
          <Badge tone={TYPE_TONES[type]}>{TYPE_LABELS[type]}</Badge>
          {kind ? (
            <span className="text-xs text-muted-foreground">
              {EXPENSE_KIND_LABELS[kind]}
            </span>
          ) : null}
        </div>
      )
    },
  },
  {
    accessorKey: "amount",
    header: "Valor",
    cell: ({ row }) => (
      <span
        className={`font-mono font-semibold tabular-nums ${amountClass(row.original.transactionType)}`}
      >
        {formatCurrency(Number(row.original.amount))}
      </span>
    ),
  },
  {
    accessorKey: "date",
    header: "Data",
    cell: ({ getValue }) => formatDate(getValue<string>()),
  },
  {
    id: "createdBy",
    header: "Cadastrado por",
    cell: ({ row }) => row.original.accountMember.user.name,
  },
]

export const RecentMovimentsTable = () => {
  const { page, pageSize, setPage, changePageSize } = useListPagination()
  const { data, isLoading, isError } = useRecentMoviments(page, pageSize)
  const moviments = data?.recentMoviments ?? []
  const columnsMemo = useMemo(() => columns, [])

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-xl font-bold">Movimentações recentes</h2>
        <p className="text-sm text-muted-foreground">
          Últimos lançamentos da conta, com quem cadastrou cada um.
        </p>
      </div>

      {isError ? (
        <p className="rounded-lg border bg-card py-8 text-center text-sm text-muted-foreground">
          Não foi possível carregar as movimentações recentes.
        </p>
      ) : (
        <>
          <DataTable
            columns={columnsMemo}
            data={moviments}
            isLoading={isLoading}
            emptyLabel="Nenhuma movimentação recente."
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
        </>
      )}
    </div>
  )
}
