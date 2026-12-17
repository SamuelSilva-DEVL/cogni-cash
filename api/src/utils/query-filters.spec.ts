import {
  emptyQueryToUndefined,
  optionalQueryAmountSchema,
  optionalQueryDateSchema,
  optionalQueryTextSchema,
  toDayEnd,
  toDayStart,
} from "./query-filters"
import { endOfDaySaoPaulo, startOfDaySaoPaulo } from "./timezone-date"

describe("query value conversions", () => {
  test("blank query values are absent and text is trimmed", () => {
    expect(emptyQueryToUndefined("")).toBeUndefined()
    expect(emptyQueryToUndefined("   ")).toBeUndefined()
    expect(optionalQueryTextSchema.parse("  mercado ")).toBe("mercado")
    expect(optionalQueryTextSchema.parse("")).toBeUndefined()
  })

  test("amount strings become numbers and blank stays absent", () => {
    expect(optionalQueryAmountSchema.parse("40")).toBe(40)
    expect(optionalQueryAmountSchema.parse("0")).toBe(0)
    expect(optionalQueryAmountSchema.parse("")).toBeUndefined()
  })

  test("calendar dates reject days that do not exist", () => {
    expect(optionalQueryDateSchema.parse("2026-12-02")).toBe("2026-12-02")
    expect(() => optionalQueryDateSchema.parse("2026-02-31")).toThrow()
  })

  test("a calendar date becomes the full Sao Paulo day", () => {
    expect(toDayStart("2026-12-02")).toEqual(startOfDaySaoPaulo(2026, 12, 2))
    expect(toDayEnd("2026-12-02")).toEqual(endOfDaySaoPaulo(2026, 12, 2))
    expect(toDayStart("2026-02-31")).toBeUndefined()
  })
})
