import * as React from "react"
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

import { Button } from "@/src/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/src/components/ui/popover"
import { cn } from "@/lib/utils"

const MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"]

type YearMonth = {
  year: number
  month: number
}

type MonthRangeValue = {
  start: string
  end: string
}

type MonthRangePickerProps = {
  id?: string
  start?: string
  end?: string
  onChange: (range: MonthRangeValue) => void
  placeholder?: string
  disabled?: boolean
  className?: string
}

function currentYearMonth(): YearMonth {
  const now = new Date()
  return { year: now.getFullYear(), month: now.getMonth() }
}

function monthIndex(value: YearMonth) {
  return value.year * 12 + value.month
}

function compareMonths(left: YearMonth, right: YearMonth) {
  return monthIndex(left) - monthIndex(right)
}

function toMonthStart(value: YearMonth) {
  return `${value.year}-${String(value.month + 1).padStart(2, "0")}-01`
}

function parseYearMonth(value?: string | null): YearMonth | null {
  if (!value) return null
  const match = /^(\d{4})-(\d{2})/.exec(value)
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2]) - 1
  if (!year || month < 0 || month > 11) return null

  return { year, month }
}

function formatMonth(value: YearMonth) {
  return new Date(value.year, value.month, 1)
    .toLocaleDateString("pt-BR", { month: "short", year: "numeric" })
    .replace(".", "")
}

function MonthGrid({
  title,
  year,
  selected,
  rangeStart,
  rangeEnd,
  onYearChange,
  onPick,
  isMonthDisabled,
}: {
  title: string
  year: number
  selected: YearMonth | null
  rangeStart: YearMonth | null
  rangeEnd: YearMonth | null
  onYearChange: (year: number) => void
  onPick: (value: YearMonth) => void
  isMonthDisabled?: (value: YearMonth) => boolean
}) {
  return (
    <div>
      <p className="mb-2 text-xs font-medium text-muted-foreground">{title}</p>
      <div className="mb-2 flex items-center justify-between">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-7"
          onClick={() => onYearChange(year - 1)}
          aria-label={`Ano anterior de ${title}`}
        >
          <ChevronLeftIcon className="size-4" />
        </Button>
        <span className="text-sm font-medium">{year}</span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-7"
          onClick={() => onYearChange(year + 1)}
          aria-label={`Próximo ano de ${title}`}
        >
          <ChevronRightIcon className="size-4" />
        </Button>
      </div>
      <div className="grid grid-cols-3 gap-1">
        {MONTHS.map((label, month) => {
          const value = { year, month }
          const disabled = isMonthDisabled?.(value) ?? false
          const isSelected =
            selected != null && compareMonths(selected, value) === 0
          const inRange =
            rangeStart != null &&
            rangeEnd != null &&
            compareMonths(rangeEnd, rangeStart) >= 0 &&
            compareMonths(value, rangeStart) >= 0 &&
            compareMonths(value, rangeEnd) <= 0

          return (
            <button
              key={label}
              type="button"
              disabled={disabled}
              onClick={() => onPick(value)}
              className={cn(
                "h-8 rounded-md text-xs font-medium transition-colors",
                "hover:bg-accent hover:text-accent-foreground",
                "disabled:pointer-events-none disabled:opacity-40",
                inRange && !isSelected && "bg-primary/10 text-foreground",
                isSelected && "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground",
              )}
            >
              {label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function MonthRangePicker({
  id,
  start,
  end,
  onChange,
  placeholder = "Selecione o período",
  disabled,
  className,
}: MonthRangePickerProps) {
  const [open, setOpen] = React.useState(false)
  const [draftStart, setDraftStart] = React.useState<YearMonth | null>(null)
  const [draftEnd, setDraftEnd] = React.useState<YearMonth | null>(null)
  const [startYear, setStartYear] = React.useState(() => currentYearMonth().year)
  const [endYear, setEndYear] = React.useState(() => currentYearMonth().year)

  const committedStart = parseYearMonth(start)
  const committedEnd = parseYearMonth(end)
  const rangeIsInvalid =
    draftStart != null && draftEnd != null && compareMonths(draftEnd, draftStart) < 0

  const openPicker = (nextOpen: boolean) => {
    if (nextOpen) {
      const today = currentYearMonth()
      const nextStart = parseYearMonth(start)
      const nextEnd = parseYearMonth(end)
      setDraftStart(nextStart)
      setDraftEnd(nextEnd)
      setStartYear(nextStart?.year ?? today.year)
      setEndYear(nextEnd?.year ?? nextStart?.year ?? today.year)
    }
    setOpen(nextOpen)
  }

  const display =
    committedStart && committedEnd
      ? `${formatMonth(committedStart)} – ${formatMonth(committedEnd)}`
      : null

  const trigger = (
    <Button
      type="button"
      variant="outline"
      id={id}
      disabled={disabled}
      data-empty={!display}
      className={cn(
        "w-full justify-between text-left font-normal data-[empty=true]:text-muted-foreground",
        className,
      )}
    >
      {display ?? <span>{placeholder}</span>}
      <ChevronDownIcon className="size-4 text-muted-foreground" />
    </Button>
  )

  const panel = (
    <div className="p-4">
      <div className="mb-3 border-b pb-3">
        <p className="text-sm font-semibold">
          {draftStart && draftEnd && !rangeIsInvalid
            ? `${formatMonth(draftStart)} – ${formatMonth(draftEnd)}`
            : "Selecione o período"}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <MonthGrid
            title="Início"
            year={startYear}
            selected={draftStart}
            rangeStart={draftStart}
            rangeEnd={draftEnd}
            onYearChange={setStartYear}
            onPick={(value) => {
              setDraftStart(value)
              setStartYear(value.year)
            }}
          />
          <MonthGrid
            title="Fim"
            year={endYear}
            selected={draftEnd}
            rangeStart={draftStart}
            rangeEnd={draftEnd}
            onYearChange={setEndYear}
            onPick={(value) => {
              if (!draftStart || compareMonths(value, draftStart) < 0) return
              setDraftEnd(value)
              setEndYear(value.year)
              onChange({
                start: toMonthStart(draftStart),
                end: toMonthStart(value),
              })
              setOpen(false)
            }}
            isMonthDisabled={(value) =>
              draftStart != null && compareMonths(value, draftStart) < 0
            }
          />
        </div>

        {rangeIsInvalid && (
          <p className="mt-3 text-sm text-destructive">
            A data final não pode ser anterior à data inicial.
          </p>
        )}
    </div>
  )

  return (
    <Popover open={open} onOpenChange={openPicker}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        avoidCollisions={false}
        className="z-[100] w-[min(calc(100vw-2rem),36rem)] touch-pan-y overflow-y-auto overscroll-contain p-0"
        style={{
          maxHeight: "min(70dvh, var(--radix-popper-available-height, 32rem))",
        }}
        onWheel={(event) => event.stopPropagation()}
        onTouchMove={(event) => event.stopPropagation()}
      >
        {panel}
      </PopoverContent>
    </Popover>
  )
}
