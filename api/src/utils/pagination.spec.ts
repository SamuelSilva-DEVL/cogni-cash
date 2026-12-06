import { paginationMeta, paginationRange } from "./pagination"

describe("pagination", () => {
  test("paginationRange skips full pages before the requested one", () => {
    expect(paginationRange(1, 10)).toEqual({ take: 10, skip: 0 })
    expect(paginationRange(3, 10)).toEqual({ take: 10, skip: 20 })
  })

  test("hasNextPage is true while later pages still exist", () => {
    expect(paginationMeta(1, 10, 47, 10)).toEqual({
      page: 1,
      pageSize: 10,
      total: 47,
      returned: 10,
      hasNextPage: true,
    })
  })

  test("hasNextPage is false on the last page, including a partial one", () => {
    expect(paginationMeta(5, 10, 47, 7).hasNextPage).toBe(false)
    expect(paginationMeta(1, 10, 10, 10).hasNextPage).toBe(false)
    expect(paginationMeta(1, 10, 0, 0).hasNextPage).toBe(false)
  })
})
