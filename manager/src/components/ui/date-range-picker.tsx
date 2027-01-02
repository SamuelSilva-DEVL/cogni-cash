import * as React from "react"
import { ChevronDownIcon } from "lucide-react"
import { ptBR } from "react-day-picker/locale"
import type { DateRange as DayPickerRange } from "react-day-picker"

import { Button } from "@/src/components/ui/button"
import { Calendar } from "@/src/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/src/components/ui/popover"
import { cn } from "@/lib/utils"
import { formatDate } from "@/src/lib/utils"
import { dashboardRangeExceedsLimit } from "@/src/lib/dashboard-dates"

export interface DateRange {
  start: Date
  end: Date
}

type DateRangePickerProps = {
  value?: DateRange | null
  onChange?: (range: DateRange) => void
  label?: string
  placeholder?: string
  className?: string
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function addDays(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

function monthStart(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

function monthEnd(date: Date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0)
}

const PRESETS: { label: string; range: (today: Date) => DateRange }[] = [
  { label: "Hoje", range: (today) => ({ start: today, end: today }) },
  {
    label: "Ontem",
    range: (today) => {
      const yesterday = addDays(today, -1)
      return { start: yesterday, end: yesterday }
    },
  },
  {
    label: "Últimos 7 dias",
    range: (today) => ({ start: addDays(today, -6), end: today }),
  },
  {
    label: "Últimos 30 dias",
    range: (today) => ({ start: addDays(today, -29), end: today }),
  },
  {
    label: "Este mês",
    range: (today) => ({ start: monthStart(today), end: today }),
  },
  {
    label: "Mês passado",
    range: (today) => {
      const previous = addDays(monthStart(today), -1)
      return { start: monthStart(previous), end: monthEnd(previous) }
    },
  },
  {
    label: "Este trimestre",
    range: (today) => ({
      start: new Date(today.getFullYear(), Math.floor(today.getMonth() / 3) * 3, 1),
      end: today,
    }),
  },
  {
    label: "Este ano",
    range: (today) => ({
      start: new Date(today.getFullYear(), 0, 1),
      end: today,
    }),
  },
]

function toDayPickerRange(range: DateRange | null | undefined): DayPickerRange | undefined {
  if (!range) return undefined
  return { from: range.start, to: range.end }
}

function fromDayPickerRange(range: DayPickerRange | undefined): DateRange | null {
  if (!range?.from) return null
  return {
    start: startOfDay(range.from),
    end: startOfDay(range.to ?? range.from),
  }
}

function formatRange(range: DateRange) {
  const start = formatDate(range.start)
  const end = formatDate(range.end)
  return start === end ? start : `${start} – ${end}`
}

export function DateRangePicker({
  value = null,
  onChange,
  label = "Período",
  placeholder = "Selecionar datas",
  className,
}: DateRangePickerProps) {
  const [open, setOpen] = React.useState(false)
  const [draft, setDraft] = React.useState<DateRange | null>(value)
  const today = startOfDay(new Date())
  const exceedsLimit = draft ? dashboardRangeExceedsLimit(draft) : false

  React.useEffect(() => {
    if (open) setDraft(value)
  }, [open, value])

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          aria-label={label}
          data-empty={!value}
          className={cn(
            "min-w-[220px] justify-between text-left font-normal data-[empty=true]:text-muted-foreground",
            className,
          )}
        >
          {value ? formatRange(value) : <span>{placeholder}</span>}
          <ChevronDownIcon className="size-4 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="z-[100] w-auto max-w-[calc(100vw-2rem)] p-0" align="end">
        <div className="flex flex-col gap-3 p-3 md:flex-row">
          <div className="flex flex-wrap gap-1 md:w-40 md:flex-col">
            {PRESETS.map((preset) => (
              <Button
                key={preset.label}
                type="button"
                variant="ghost"
                size="sm"
                className="justify-start"
                onClick={() => setDraft(preset.range(today))}
              >
                {preset.label}
              </Button>
            ))}
          </div>
          <Calendar
            mode="range"
            numberOfMonths={2}
            selected={toDayPickerRange(draft)}
            defaultMonth={draft?.start ?? today}
            locale={ptBR as React.ComponentProps<typeof Calendar>["locale"]}
            weekStartsOn={1}
            onSelect={(range) => setDraft(fromDayPickerRange(range))}
          />
        </div>
        {exceedsLimit ? (
          <p className="px-3 pb-2 text-sm text-destructive">
            O intervalo não pode ser maior que 366 dias.
          </p>
        ) : null}
        <div className="flex justify-end gap-2 border-t p-3">
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={!draft || exceedsLimit}
            onClick={() => {
              if (!draft || exceedsLimit) return
              onChange?.(draft)
              setOpen(false)
            }}
          >
            Aplicar
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
