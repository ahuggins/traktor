import type {MouseEvent} from 'react'

import {
  Pagination, PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious,
} from '@/components/ui/pagination'

/** The first, last and neighbouring pages, with gaps marked null */
function visible(page: number, count: number): Array<number | null> {
  const numbers = [...new Set([1, page - 1, page, page + 1, count])].filter(n => n >= 1 && n <= count).sort((a, b) => a - b)
  return numbers.flatMap((n, index) => (index && n - numbers[index - 1] > 1 ? [null, n] : [n]))
}

export function PageNumbers({page, count, onChange}: {page: number; count: number; onChange: (page: number) => void}) {
  const go = (to: number) => (event: MouseEvent) => {
    event.preventDefault()
    onChange(Math.min(count, Math.max(1, to)))
  }
  const faded = 'pointer-events-none opacity-40'

  return (
    <Pagination>
      <PaginationContent>
        <PaginationItem><PaginationPrevious href="#" onClick={go(page - 1)} aria-disabled={page === 1} className={page === 1 ? faded : ''} /></PaginationItem>
        {visible(page, count).map((n, index) => (
          <PaginationItem key={n ?? `gap-${index}`}>
            {n === null ? <PaginationEllipsis /> : <PaginationLink href="#" isActive={n === page} onClick={go(n)}>{n}</PaginationLink>}
          </PaginationItem>
        ))}
        <PaginationItem><PaginationNext href="#" onClick={go(page + 1)} aria-disabled={page === count} className={page === count ? faded : ''} /></PaginationItem>
      </PaginationContent>
    </Pagination>
  )
}
