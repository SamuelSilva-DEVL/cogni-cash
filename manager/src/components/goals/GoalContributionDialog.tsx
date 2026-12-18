import React, { useEffect } from "react"
import { isAxiosError } from "axios"
import { toast } from "sonner"
import z from "zod"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Goal } from "@/src/types"
import { useAddGoalContribution } from "@/src/hooks/use-goals"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/src/components/ui/dialog"
import { Button } from "@/src/components/ui/button"
import { Input } from "@/src/components/ui/input"
import { Label } from "@/src/components/ui/label"
import { DatePicker } from "@/src/components/ui/date-picker"
import {
  formatCurrencyInput,
  isPositiveCurrency,
  parseCurrencyInput,
} from "@/src/lib/currency"

interface GoalContributionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  goal: Goal
}

const contributionSchema = z.object({
  amount: z
    .string()
    .min(1, "Campo obrigatório")
    .refine(isPositiveCurrency, "Informe um valor maior que zero"),
  date: z.string().min(1, "Informe a data"),
})

type ContributionSchema = z.infer<typeof contributionSchema>

function todayInputValue() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${now.getFullYear()}-${month}-${day}`
}

export const GoalContributionDialog = ({
  open,
  onOpenChange,
  goal,
}: GoalContributionDialogProps) => {
  const addContribution = useAddGoalContribution()

  const {
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<ContributionSchema>({
    resolver: zodResolver(contributionSchema),
    defaultValues: {
      amount: "0,00",
      date: todayInputValue(),
    },
  })

  useEffect(() => {
    if (open) {
      reset({
        amount: "0,00",
        date: todayInputValue(),
      })
    }
  }, [open, reset])

  const amount = watch("amount")
  const date = watch("date")

  const onSubmit = async (data: ContributionSchema) => {
    try {
      await addContribution.mutateAsync({
        id: goal.id,
        amount: parseCurrencyInput(data.amount),
        date: data.date,
      })
      toast.success("Valor adicionado à meta.")
      onOpenChange(false)
    } catch (err) {
      const fallback = "Não foi possível adicionar o valor."
      const message = isAxiosError(err)
        ? (err.response?.data?.message as string | undefined) ?? fallback
        : fallback
      toast.error(message)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">
            Adicionar valor
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)}>
          <div className="space-y-5 px-6 py-5">
            <p className="text-sm text-muted-foreground">
              Esse valor entra no progresso de {goal.name} e no histórico do mês escolhido.
            </p>

            <div className="space-y-1.5">
              <Label htmlFor="contributionAmount">Valor adicionado (R$)</Label>
              <Input
                id="contributionAmount"
                inputMode="numeric"
                placeholder="0,00"
                className="font-mono tabular-nums"
                value={amount}
                onChange={(event) =>
                  setValue("amount", formatCurrencyInput(event.target.value), {
                    shouldValidate: true,
                    shouldDirty: true,
                  })
                }
              />
              {errors.amount && (
                <p className="text-sm text-red-600">{errors.amount.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="contributionDate">Data do aporte</Label>
              <DatePicker
                id="contributionDate"
                value={date}
                onChange={(nextDate) =>
                  setValue("date", nextDate, {
                    shouldValidate: true,
                    shouldDirty: true,
                  })
                }
              />
              {errors.date && (
                <p className="text-sm text-red-600">{errors.date.message}</p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="cancel"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="soft"
              disabled={addContribution.isPending}
              className="min-w-[110px]"
            >
              {addContribution.isPending ? "Salvando..." : "Adicionar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
