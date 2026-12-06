import React, { useEffect } from "react"
import { isAxiosError } from "axios"
import { toast } from "sonner"
import z from "zod"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/src/components/ui/dialog"
import { Button } from "@/src/components/ui/button"
import { Input } from "@/src/components/ui/input"
import { FieldSelect } from "@/src/components/ui/field-select"
import { Label } from "@/src/components/ui/label"
import { DatePicker } from "@/src/components/ui/date-picker"
import { MonthRangePicker } from "@/src/components/ui/month-range-picker"
import { useCreateExpense, useUpdateExpense } from "@/src/hooks/use-transactions"
import {
  formatCurrencyFromNumber,
  formatCurrencyInput,
  isPositiveCurrency,
  parseCurrencyInput,
} from "@/src/lib/currency"
import {
  calculateInstallmentAmount,
  countInclusiveMonths,
} from "@/src/lib/installment"
import { CATEGORY_LABELS } from "@/src/lib/mockData"
import { formatCurrency } from "@/src/lib/utils"
import { Expense } from "@/src/types"

interface ExpenseFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode?: "create" | "edit"
  expense?: Expense
}

const expenseSchema = z
  .object({
    value: z
      .string()
      .min(1, "Campo obrigatório")
      .refine(isPositiveCurrency, "Informe um valor válido maior que zero"),
    category: z.string().min(1, "Campo obrigatório"),
    type: z.enum(["fixo", "variavel", "parcelado"]),
    date: z.string().min(1, "Campo obrigatório"),
    installmentStartsAt: z.string().optional(),
    installmentEndsAt: z.string().optional(),
    description: z.string().min(1, "Campo obrigatório"),
  })
  .superRefine((data, ctx) => {
    if (data.type === "parcelado") {
      if (!data.installmentStartsAt) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Campo obrigatório",
          path: ["installmentStartsAt"],
        })
      }
      if (!data.installmentEndsAt) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Campo obrigatório",
          path: ["installmentEndsAt"],
        })
      }
      if (
        data.installmentStartsAt &&
        data.installmentEndsAt &&
        countInclusiveMonths(data.installmentStartsAt, data.installmentEndsAt) < 1
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Data final deve ser igual ou posterior à data inicial",
          path: ["installmentEndsAt"],
        })
      }
    }
  })

type ExpenseSchema = z.infer<typeof expenseSchema>

const today = () => new Date().toISOString().split("T")[0]

const DEFAULT_VALUES: ExpenseSchema = {
  value: "0,00",
  category: "alimentacao",
  type: "variavel",
  date: today(),
  installmentStartsAt: today(),
  installmentEndsAt: today(),
  description: "",
}

const TYPE_LABELS: Record<Expense["type"], string> = {
  fixo: "Fixa",
  variavel: "Variável",
  parcelado: "Parcelada",
}

function expenseToFormValues(expense?: Expense): ExpenseSchema {
  if (!expense) {
    return {
      ...DEFAULT_VALUES,
      date: today(),
      installmentStartsAt: today(),
      installmentEndsAt: today(),
    }
  }

  return {
    value: formatCurrencyFromNumber(expense.value),
    category: expense.category,
    type: expense.type,
    date: expense.date,
    installmentStartsAt: expense.installmentStartsAt ?? today(),
    installmentEndsAt: expense.installmentEndsAt ?? today(),
    description: expense.description,
  }
}

export function ExpenseFormDialog({
  open,
  onOpenChange,
  mode = "create",
  expense,
}: ExpenseFormDialogProps) {
  const createExpense = useCreateExpense()
  const updateExpense = useUpdateExpense()
  const isSaving = createExpense.isPending || updateExpense.isPending

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ExpenseSchema>({
    resolver: zodResolver(expenseSchema),
    defaultValues: DEFAULT_VALUES,
  })

  const value = watch("value")
  const date = watch("date")
  const type = watch("type")
  const installmentStartsAt = watch("installmentStartsAt")
  const installmentEndsAt = watch("installmentEndsAt")

  const isInstallment = type === "parcelado"
  const months =
    isInstallment && installmentStartsAt && installmentEndsAt
      ? countInclusiveMonths(installmentStartsAt, installmentEndsAt)
      : 0
  const installmentPreview =
    isInstallment && installmentStartsAt && installmentEndsAt
      ? calculateInstallmentAmount(
          parseCurrencyInput(value),
          installmentStartsAt,
          installmentEndsAt,
        )
      : null

  useEffect(() => {
    if (open) {
      reset(expenseToFormValues(mode === "edit" ? expense : undefined))
    }
  }, [open, mode, expense, reset])

  const onSubmit = async (data: ExpenseSchema) => {
    const isParcelado = data.type === "parcelado"
    const payload = {
      value: parseCurrencyInput(data.value),
      category: data.category as Expense["category"],
      type: data.type,
      date: data.date,
      description: data.description,
      installmentStartsAt: isParcelado ? (data.installmentStartsAt ?? null) : null,
      installmentEndsAt: isParcelado ? (data.installmentEndsAt ?? null) : null,
      installmentAmount: null,
    }

    try {
      if (mode === "edit") {
        if (!expense) return

        await updateExpense.mutateAsync({ id: expense.id, ...payload })
        toast.success("Despesa atualizada", {
          description: "As alterações já estão no seu histórico.",
        })
        onOpenChange(false)
        return
      }

      await createExpense.mutateAsync(payload)
      toast.success("Despesa registrada", { description: "Já está no seu histórico." })
      reset(expenseToFormValues())
      onOpenChange(false)
    } catch (err) {
      const fallback =
        mode === "edit"
          ? "Não foi possível atualizar a despesa."
          : "Não foi possível registrar a despesa."
      toast.error(
        isAxiosError(err)
          ? ((err.response?.data?.message as string | undefined) ?? fallback)
          : fallback,
      )
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">
            {mode === "edit" ? "Editar despesa" : "Nova despesa"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)}>
          <div className="space-y-4 px-6 py-5">
            <div className="space-y-1.5">
              <Label>Tipo</Label>
              <div className="flex flex-wrap gap-4 pt-0.5">
                {(["fixo", "variavel", "parcelado"] as Expense["type"][]).map((t) => (
                  <label key={t} className="flex cursor-pointer items-center gap-2">
                    <input
                      type="radio"
                      value={t}
                      className="h-4 w-4 accent-brand"
                      {...register("type")}
                    />
                    <span className="text-sm">{TYPE_LABELS[t]}</span>
                  </label>
                ))}
              </div>
              {errors.type && (
                <p className="text-sm text-destructive">{errors.type.message}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="exp-value">Valor (R$)</Label>
                <Input
                  id="exp-value"
                  inputMode="numeric"
                  placeholder="0,00"
                  className="font-mono tabular-nums"
                  value={value}
                  onChange={(e) =>
                    setValue("value", formatCurrencyInput(e.target.value), {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                  }
                />
                {errors.value && (
                  <p className="text-sm text-destructive">{errors.value.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="exp-date">Data</Label>
                <DatePicker
                  id="exp-date"
                  value={date ?? ""}
                  onChange={(nextDate) =>
                    setValue("date", nextDate, {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                  }
                />
                {errors.date && (
                  <p className="text-sm text-destructive">{errors.date.message}</p>
                )}
              </div>
            </div>

            {isInstallment && (
              <div className="space-y-1.5">
                <Label htmlFor="exp-period">Período do parcelamento</Label>
                <MonthRangePicker
                  id="exp-period"
                  start={installmentStartsAt}
                  end={installmentEndsAt}
                  onChange={({ start, end }) => {
                    setValue("installmentStartsAt", start, {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                    setValue("installmentEndsAt", end, {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                  }}
                />
                {(errors.installmentStartsAt || errors.installmentEndsAt) && (
                  <p className="text-sm text-destructive">
                    {errors.installmentEndsAt?.message ??
                      errors.installmentStartsAt?.message}
                  </p>
                )}
              </div>
            )}

            {isInstallment && months > 0 && installmentPreview != null && (
              <p className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
                {months} {months === 1 ? "parcela" : "parcelas"} de{" "}
                <span className="font-mono font-semibold text-foreground">
                  {formatCurrency(installmentPreview)}
                </span>
              </p>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="exp-description">Descrição</Label>
              <Input
                id="exp-description"
                placeholder="Ex: Supermercado do mês"
                {...register("description")}
              />
              {errors.description && (
                <p className="text-sm text-destructive">{errors.description.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="exp-category">Categoria</Label>
              <FieldSelect id="exp-category" {...register("category")}>
                {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </FieldSelect>
              {errors.category && (
                <p className="text-sm text-destructive">{errors.category.message}</p>
              )}
            </div>

          </div>

          <DialogFooter>
            <Button type="button" variant="cancel" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="soft" disabled={isSaving} className="min-w-[120px]">
              {mode === "edit"
                ? isSaving
                  ? "Salvando..."
                  : "Salvar alterações"
                : isSaving
                  ? "Registrando..."
                  : "Registrar despesa"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
