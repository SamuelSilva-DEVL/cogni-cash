import { randomUUID } from "node:crypto"
import { calendarDateInSaoPaulo } from "@/utils/timezone-date"

export function withTransactionSeries<T extends { date: Date }>(data: T) {
  const id = randomUUID()
  const period = calendarDateInSaoPaulo(data.date)

  return {
    ...data,
    id,
    seriesId: id,
    periodYear: period.year,
    periodMonth: period.month,
  }
}
