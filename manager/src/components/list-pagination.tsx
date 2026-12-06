import { useEffect, useId, useState, type MouseEvent } from "react"
import { Label } from "@/src/components/ui/label"
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/src/components/ui/pagination"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/src/components/ui/select"

export const PAGE_SIZE_OPTIONS = [10, 20, 30, 50] as const

export type PageSizeOption = (typeof PAGE_SIZE_OPTIONS)[number]

type PageItem = number | "ellipsis"

export function useListPagination() {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState<PageSizeOption>(10)

  function changePageSize(value: string) {
    const next = Number(value)
    if (!PAGE_SIZE_OPTIONS.includes(next as PageSizeOption)) return
    setPageSize(next as PageSizeOption)
    setPage(1)
  }

  return { page, pageSize, setPage, changePageSize }
}

function pageItems(current: number, totalPages: number): PageItem[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }

  const items: PageItem[] = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(totalPages - 1, current + 1)

  if (start > 2) items.push("ellipsis")
  for (let item = start; item <= end; item += 1) items.push(item)
  if (end < totalPages - 1) items.push("ellipsis")
  items.push(totalPages)

  return items
}

type ListPaginationProps = {
  page: number
  pageSize: PageSizeOption
  total: number
  onPageChange: (page: number) => void
  onPageSizeChange: (value: string) => void
}

export function ListPagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
}: ListPaginationProps) {
  const pageSizeId = useId()
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const hasPreviousPage = page > 1
  const hasNextPage = page * pageSize < total

  useEffect(() => {
    if (page > totalPages) onPageChange(totalPages)
  }, [page, totalPages, onPageChange])

  const rangeStart = total === 0 ? 0 : (page - 1) * pageSize + 1
  const rangeEnd = total === 0 ? 0 : Math.min(page * pageSize, total)

  function goTo(event: MouseEvent<HTMLAnchorElement>, nextPage: number) {
    event.preventDefault()
    if (nextPage < 1 || nextPage > totalPages || nextPage === page) return
    onPageChange(nextPage)
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <Label htmlFor={pageSizeId}>Por página</Label>
          <Select value={String(pageSize)} onValueChange={onPageSizeChange}>
            <SelectTrigger id={pageSizeId} size="sm" className="w-[4.5rem] bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZE_OPTIONS.map((option) => (
                <SelectItem key={option} value={String(option)}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <p className="text-sm text-muted-foreground">
          {total === 0 ? "0 de 0" : `${rangeStart}–${rangeEnd} de ${total}`}
        </p>
      </div>

      <Pagination className="mx-0 w-auto sm:justify-end">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              href="#"
              text="Anterior"
              aria-label="Página anterior"
              aria-disabled={!hasPreviousPage}
              tabIndex={hasPreviousPage ? undefined : -1}
              className={hasPreviousPage ? undefined : "pointer-events-none opacity-50"}
              onClick={(event) => goTo(event, page - 1)}
            />
          </PaginationItem>
          {pageItems(page, totalPages).map((item, index) => (
            <PaginationItem key={item === "ellipsis" ? `ellipsis-${index}` : item}>
              {item === "ellipsis" ? (
                <PaginationEllipsis />
              ) : (
                <PaginationLink
                  href="#"
                  isActive={item === page}
                  aria-label={`Página ${item}`}
                  onClick={(event) => goTo(event, item)}
                >
                  {item}
                </PaginationLink>
              )}
            </PaginationItem>
          ))}
          <PaginationItem>
            <PaginationNext
              href="#"
              text="Próxima"
              aria-label="Próxima página"
              aria-disabled={!hasNextPage}
              tabIndex={hasNextPage ? undefined : -1}
              className={hasNextPage ? undefined : "pointer-events-none opacity-50"}
              onClick={(event) => {
                if (!hasNextPage) {
                  event.preventDefault()
                  return
                }
                goTo(event, page + 1)
              }}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  )
}
