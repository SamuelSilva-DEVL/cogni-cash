import z from "zod"

export const pageQuerySchema = z
  .string()
  .optional()
  .default("1")
  .transform(Number)
  .pipe(z.number().int().min(1))

export const perPageQuerySchema = z
  .string()
  .optional()
  .default("10")
  .transform(Number)
  .pipe(z.number().int().min(1).max(50))

export function paginationRange(page: number, perPage: number) {
  return {
    take: perPage,
    skip: (page - 1) * perPage,
  }
}

export function paginationMeta(
  page: number,
  perPage: number,
  total: number,
  returned: number,
) {
  return {
    page,
    pageSize: perPage,
    total,
    returned,
    hasNextPage: page * perPage < total,
  }
}
