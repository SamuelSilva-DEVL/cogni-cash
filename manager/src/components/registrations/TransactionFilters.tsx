import { useState } from "react"
import { ListFilter, Search, X } from "lucide-react"
import type { TransactionQueryFilters } from "@/src/api/types"
import { formatCurrencyInput, parseCurrencyInput } from "@/src/lib/currency"
import { cn } from "@/src/lib/utils"
import { Badge } from "@/src/components/ui/badge"
import { Button } from "@/src/components/ui/button"
import { Input } from "@/src/components/ui/input"
import { DatePicker } from "@/src/components/ui/date-picker"
import { Label } from "@/src/components/ui/label"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/src/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/src/components/ui/select"
import { CATEGORY_LABELS } from "@/src/lib/mockData"

const ALL_VALUE = "all"

export type TransactionFilterValues = {
  search: string
  category: string
  type: string
  recurrence: string
  dateFrom: string
  dateTo: string
  valueMin: string
  valueMax: string
}

export const EMPTY_TRANSACTION_FILTERS: TransactionFilterValues = {
  search: "",
  category: "",
  type: "",
  recurrence: "",
  dateFrom: "",
  dateTo: "",
  valueMin: "",
  valueMax: "",
}

export function toTransactionQueryFilters(
  filters: TransactionFilterValues,
): TransactionQueryFilters {
  const search = filters.search.trim()
  const query: TransactionQueryFilters = {}

  if (search) query.search = search
  if (filters.category) {
    query.categoryName = CATEGORY_LABELS[filters.category] ?? filters.category
  }
  if (filters.type === "fixo") query.expenseKind = "FIXED"
  else if (filters.type === "variavel") query.expenseKind = "VARIABLE"
  else if (filters.type === "parcelado") query.expenseKind = "INSTALLMENT"
  if (filters.recurrence === "mensal") query.recurrence = "MONTHLY"
  else if (filters.recurrence === "unico") query.recurrence = "ONCE"
  if (filters.dateFrom) query.dateFrom = filters.dateFrom
  if (filters.dateTo) query.dateTo = filters.dateTo
  if (filters.valueMin) query.amountMin = parseCurrencyInput(filters.valueMin)
  if (filters.valueMax) query.amountMax = parseCurrencyInput(filters.valueMax)

  return query
}

type TransactionFiltersProps = {
  variant: "expense" | "receipt" | "subscription"
  value: TransactionFilterValues
  onChange: (next: TransactionFilterValues) => void
  className?: string
}

function countActiveFilters(
  variant: "expense" | "receipt" | "subscription",
  value: TransactionFilterValues,
) {
  let count = 0
  if (value.search.trim()) count += 1
  if (value.dateFrom || value.dateTo) count += 1
  if (value.valueMin || value.valueMax) count += 1
  if (variant === "expense") {
    if (value.category) count += 1
    if (value.type) count += 1
  } else if (variant === "subscription") {
    if (value.category) count += 1
  } else if (value.recurrence) {
    count += 1
  }
  return count
}

export function TransactionFilters({
  variant,
  value,
  onChange,
  className,
}: TransactionFiltersProps) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(value)
  const activeFilters = countActiveFilters(variant, value)
  const searchPlaceholder =
    variant === "receipt" ? "Buscar origem…" : "Buscar descrição…"

  const patchDraft = (partial: Partial<TransactionFilterValues>) => {
    setDraft((current) => ({ ...current, ...partial }))
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) setDraft(value)
    setOpen(nextOpen)
  }

  const handleApply = () => {
    onChange(draft)
    setOpen(false)
  }

  const handleClearApplied = () => {
    onChange({ ...EMPTY_TRANSACTION_FILTERS })
    setDraft({ ...EMPTY_TRANSACTION_FILTERS })
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <Popover open={open} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline">
            <ListFilter className="size-4" />
            Filtros
            {activeFilters > 0 && (
              <Badge className="ml-0.5">
                {activeFilters}
              </Badge>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          side="bottom"
          align="start"
          avoidCollisions={false}
          className="w-[min(360px,calc(100vw-2rem))] touch-pan-y overflow-y-auto overscroll-contain p-4"
          style={{
            maxHeight: "min(32rem, var(--radix-popper-available-height, calc(100dvh - 5.5rem)))",
          }}
          onInteractOutside={(event) => {
            const targets = [event.target, event.detail.originalEvent.target]
            const isNestedLayer = targets.some(
              (target) =>
                target instanceof Element &&
                Boolean(
                  target.closest(
                    "[data-slot='popover-content'], [data-slot='calendar'], [data-slot='select-content']",
                  ),
                ),
            )
            if (isNestedLayer) event.preventDefault()
          }}
        >
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              handleApply()
            }}
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor="filter-search">
                {variant === "receipt" ? "Origem" : "Descrição"}
              </Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="filter-search"
                  type="search"
                  value={draft.search}
                  onChange={(e) => patchDraft({ search: e.target.value })}
                  placeholder={searchPlaceholder}
                  className="h-10 pl-9"
                />
              </div>
            </div>

            {variant === "expense" && (
              <div className="flex flex-col gap-2">
                <Label>Tipo</Label>
                <Select
                  value={draft.type || ALL_VALUE}
                  onValueChange={(type) =>
                    patchDraft({ type: type === ALL_VALUE ? "" : type })
                  }
                >
                  <SelectTrigger className="h-10 w-full">
                    <SelectValue placeholder="Todos os tipos" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_VALUE}>Todos os tipos</SelectItem>
                    <SelectItem value="fixo">Fixa</SelectItem>
                    <SelectItem value="variavel">Variável</SelectItem>
                    <SelectItem value="parcelado">Parcelada</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {variant !== "receipt" && (
              <div className="flex flex-col gap-2">
                <Label>Categoria</Label>
                <Select
                  value={draft.category || ALL_VALUE}
                  onValueChange={(category) =>
                    patchDraft({
                      category: category === ALL_VALUE ? "" : category,
                    })
                  }
                >
                  <SelectTrigger className="h-10 w-full">
                    <SelectValue placeholder="Todas as categorias" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_VALUE}>
                      Todas as categorias
                    </SelectItem>
                    {Object.entries(CATEGORY_LABELS).map(([id, label]) => (
                      <SelectItem key={id} value={id}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {variant === "receipt" && (
              <div className="flex flex-col gap-2">
                <Label>Recorrência</Label>
                <Select
                  value={draft.recurrence || ALL_VALUE}
                  onValueChange={(recurrence) =>
                    patchDraft({
                      recurrence: recurrence === ALL_VALUE ? "" : recurrence,
                    })
                  }
                >
                  <SelectTrigger className="h-10 w-full">
                    <SelectValue placeholder="Todas as recorrências" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_VALUE}>Todas as recorrências</SelectItem>
                    <SelectItem value="unico">Única</SelectItem>
                    <SelectItem value="mensal">Mensal</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-2">
                <Label htmlFor="filter-date-from">Data inicial</Label>
                <DatePicker
                  id="filter-date-from"
                  value={draft.dateFrom}
                  clearable
                  placeholder="Inicial"
                  onChange={(dateFrom) => patchDraft({ dateFrom })}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="filter-date-to">Data final</Label>
                <DatePicker
                  id="filter-date-to"
                  value={draft.dateTo}
                  clearable
                  placeholder="Final"
                  onChange={(dateTo) => patchDraft({ dateTo })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-2">
                <Label htmlFor="filter-value-min">Valor mín.</Label>
                <Input
                  id="filter-value-min"
                  inputMode="numeric"
                  placeholder="0,00"
                  value={draft.valueMin}
                  onChange={(e) =>
                    patchDraft({ valueMin: formatCurrencyInput(e.target.value) })
                  }
                  className="font-mono tabular-nums"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="filter-value-max">Valor máx.</Label>
                <Input
                  id="filter-value-max"
                  inputMode="numeric"
                  placeholder="0,00"
                  value={draft.valueMax}
                  onChange={(e) =>
                    patchDraft({ valueMax: formatCurrencyInput(e.target.value) })
                  }
                  className="font-mono tabular-nums"
                />
              </div>
            </div>

            <Button type="submit" variant="soft" className="w-full">
              Aplicar filtros
            </Button>
          </form>
        </PopoverContent>
      </Popover>

      {activeFilters > 0 && (
        <Button type="button" variant="ghost" size="sm" onClick={handleClearApplied}>
          <X className="size-3.5" />
          Limpar
        </Button>
      )}
    </div>
  )
}
