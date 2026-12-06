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
import { Label } from "@/src/components/ui/label"
import { DatePicker } from "@/src/components/ui/date-picker"
import { useCreateSubscription, useUpdateSubscription } from "@/src/hooks/use-transactions"
import {
  formatCurrencyFromNumber,
  formatCurrencyInput,
  isPositiveCurrency,
  parseCurrencyInput,
} from "@/src/lib/currency"
import { Subscription } from "@/src/types"

interface SubscriptionFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode?: "create" | "edit"
  subscription?: Subscription
}

const subscriptionSchema = z.object({
  value: z
    .string()
    .min(1, "Campo obrigatório")
    .refine(isPositiveCurrency, "Informe um valor válido maior que zero"),
  date: z.string().min(1, "Campo obrigatório"),
  description: z.string().min(1, "Campo obrigatório"),
})

type SubscriptionSchema = z.infer<typeof subscriptionSchema>

const DEFAULT_VALUES: SubscriptionSchema = {
  value: "0,00",
  date: new Date().toISOString().split("T")[0],
  description: "",
}

function subscriptionToFormValues(subscription?: Subscription): SubscriptionSchema {
  if (!subscription) {
    return {
      ...DEFAULT_VALUES,
      date: new Date().toISOString().split("T")[0],
    }
  }

  return {
    value: formatCurrencyFromNumber(subscription.value),
    date: subscription.date,
    description: subscription.description,
  }
}

export function SubscriptionFormDialog({
  open,
  onOpenChange,
  mode = "create",
  subscription,
}: SubscriptionFormDialogProps) {
  const createSubscription = useCreateSubscription()
  const updateSubscription = useUpdateSubscription()
  const isSaving = createSubscription.isPending || updateSubscription.isPending

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<SubscriptionSchema>({
    resolver: zodResolver(subscriptionSchema),
    defaultValues: DEFAULT_VALUES,
  })

  const value = watch("value")
  const date = watch("date")

  useEffect(() => {
    if (open) {
      reset(subscriptionToFormValues(mode === "edit" ? subscription : undefined))
    }
  }, [open, mode, subscription, reset])

  const onSubmit = async (data: SubscriptionSchema) => {
    const payload = {
      value: parseCurrencyInput(data.value),
      date: data.date,
      description: data.description,
    }

    try {
      if (mode === "edit") {
        if (!subscription) return

        await updateSubscription.mutateAsync({
          id: subscription.id,
          category: subscription.category,
          ...payload,
        })
        toast.success("Assinatura atualizada", {
          description: "As alterações já estão no seu histórico.",
        })
        onOpenChange(false)
        return
      }

      await createSubscription.mutateAsync(payload)
      toast.success("Assinatura registrada", { description: "Já está no seu histórico." })
      reset(subscriptionToFormValues())
      onOpenChange(false)
    } catch (err) {
      const fallback =
        mode === "edit"
          ? "Não foi possível atualizar a assinatura."
          : "Não foi possível registrar a assinatura."
      toast.error(
        isAxiosError(err)
          ? ((err.response?.data?.message as string | undefined) ?? fallback)
          : fallback,
      )
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">
            {mode === "edit" ? "Editar assinatura" : "Nova assinatura"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)}>
          <div className="space-y-4 px-6 py-5">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="sub-value">Valor (R$)</Label>
                <Input
                  id="sub-value"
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
                <Label htmlFor="sub-date">Data</Label>
                <DatePicker
                  id="sub-date"
                  value={date}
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

            <div className="space-y-1.5">
              <Label htmlFor="sub-description">Descrição</Label>
              <Input
                id="sub-description"
                placeholder="Ex: Netflix"
                {...register("description")}
              />
              {errors.description && (
                <p className="text-sm text-destructive">{errors.description.message}</p>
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
                  : "Registrar assinatura"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
