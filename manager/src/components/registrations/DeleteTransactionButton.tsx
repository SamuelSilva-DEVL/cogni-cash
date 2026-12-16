import { useState } from "react"
import { ColumnDef } from "@tanstack/react-table"
import { Pencil, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/src/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/src/components/ui/dialog"
import { useDeleteTransaction } from "@/src/hooks/use-transactions"

interface DeleteTransactionButtonProps {
  id: string
  name: string
}

export function DeleteTransactionButton({
  id,
  name,
}: DeleteTransactionButtonProps) {
  const [open, setOpen] = useState(false)
  const deleteTransaction = useDeleteTransaction()

  const handleConfirm = async () => {
    try {
      await deleteTransaction.mutateAsync(id)
      toast.success("Transação excluída com sucesso!")
      setOpen(false)
    } catch {
      toast.error("Não foi possível excluir a transação.")
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-8 w-8 text-muted-foreground hover:bg-red-50 hover:text-destructive dark:hover:bg-red-950/40"
        onClick={() => setOpen(true)}
        aria-label={`Excluir ${name}`}
      >
        <Trash2 className="h-4 w-4" />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir transação</DialogTitle>
            <DialogDescription>
              Deseja excluir <strong>{name}</strong>? Esta ação não pode ser
              desfeita.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="cancel" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirm}
              disabled={deleteTransaction.isPending}
            >
              {deleteTransaction.isPending ? "Excluindo..." : "Excluir"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

export function deleteTransactionColumn<T extends { id: string }>(
  getName: (row: T) => string,
  onEdit?: (row: T) => void,
): ColumnDef<T> {
  return {
    id: "actions",
    header: () => <span className="sr-only">Ações</span>,
    enableSorting: false,
    cell: ({ row }) => (
      <div className="flex justify-end gap-1">
        {onEdit && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground hover:bg-muted hover:text-foreground"
            onClick={() => onEdit(row.original)}
            aria-label={`Editar ${getName(row.original)}`}
          >
            <Pencil className="h-4 w-4" />
          </Button>
        )}
        <DeleteTransactionButton
          id={row.original.id}
          name={getName(row.original)}
        />
      </div>
    ),
  }
}
