import z from "zod"
import {
  endOfDaySaoPaulo,
  startOfDaySaoPaulo,
  type CalendarDate,
} from "@/utils/timezone-date"

/** Query vazia vira ausência de valor. Texto preenchido volta sem espaços nas pontas. */
export function emptyQueryToUndefined(value: unknown) {
  if (value === undefined || value === null) return undefined
  if (typeof value === "string" && value.trim() === "") return undefined
  return typeof value === "string" ? value.trim() : value
}

export const optionalQueryTextSchema = z.preprocess(
  emptyQueryToUndefined,
  z.string().max(200).optional(),
)

export const optionalQueryAmountSchema = z.preprocess(
  emptyQueryToUndefined,
  z.coerce.number().nonnegative().optional(),
)

export function optionalQueryEnum<const T extends readonly [string, ...string[]]>(
  values: T,
) {
  return z.preprocess(emptyQueryToUndefined, z.enum(values).optional())
}

export function parseCalendarDate(value: string): CalendarDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null
  }

  return { year, month, day }
}

const calendarDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => parseCalendarDate(value) != null)

export const optionalQueryDateSchema = z.preprocess(
  emptyQueryToUndefined,
  calendarDateSchema.optional(),
)

/** `YYYY-MM-DD` vira o início daquele dia em America/Sao_Paulo. */
export function toDayStart(value: string) {
  const date = parseCalendarDate(value)
  if (!date) return undefined
  return startOfDaySaoPaulo(date.year, date.month, date.day)
}

/** `YYYY-MM-DD` vira o fim daquele dia em America/Sao_Paulo. */
export function toDayEnd(value: string) {
  const date = parseCalendarDate(value)
  if (!date) return undefined
  return endOfDaySaoPaulo(date.year, date.month, date.day)
}
