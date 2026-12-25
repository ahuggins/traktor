import {cn} from 'cn'
import {ArrowDown, ArrowUp, ChevronRight} from 'lucide-react'
import {useRef, useState} from 'react'

import {ListingDetails} from '@/components/listing-details'
import {Filters, ListingFilters, matches, NO_FILTERS} from '@/components/listing-filters'
import {PageNumbers} from '@/components/page-numbers'
import {Button} from '@/components/ui/button'
import {Collapsible, CollapsibleContent} from '@/components/ui/collapsible'
import {Skeleton} from '@/components/ui/skeleton'
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from '@/components/ui/table'
import {Listing} from '@/runs'

interface Column {
  name: string
  width: string
  read: (listing: Listing) => string | number | null
  format?: (value: number) => string
}

const PER_PAGE = 100

const columns: Column[] = [
  {name: 'Title', width: '20%', read: l => l.title},
  {name: 'Year', width: '7%', read: l => l.year},
  {name: 'Hours', width: '8%', read: l => l.hours, format: v => v.toLocaleString()},
  {name: 'Price', width: '10%', read: l => l.price, format: v => `$${v.toLocaleString()}`},
  {name: 'Sold', width: '11%', read: l => l.sold_date},
  {name: 'Condition', width: '11%', read: l => l.condition},
  {name: 'Location', width: '15%', read: l => l.auction.location},
  {name: 'Auction house', width: '14%', read: l => l.auction.house},
]

export function Listings({listings}: {listings: Listing[] | null}) {
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [sort, setSort] = useState<{column: Column; direction: 1 | -1} | null>(null)
  const [chosenPage, setPage] = useState(1)
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set())

  const rows = (listings ?? []).filter(listing => matches(listing, filters))
  if (sort) {
    // empty values go last whichever way the column is sorted
    rows.sort((a, b) => {
      const x = sort.column.read(a), y = sort.column.read(b)
      if (x === null || y === null) return Number(x === null) - Number(y === null)
      return (typeof x === 'number' ? x - Number(y) : String(x).localeCompare(String(y))) * sort.direction
    })
  }

  const pageCount = Math.max(1, Math.ceil(rows.length / PER_PAGE))
  const page = Math.min(chosenPage, pageCount)
  const onPage = rows.slice((page - 1) * PER_PAGE, page * PER_PAGE)

  const scroller = useRef<HTMLDivElement>(null)
  function turnTo(next: number) {
    setPage(next)
    // the page buttons are at the bottom, so go back up to the first row
    scroller.current?.scrollTo(0, 0)
  }

  function toggle(id: string) {
    const next = new Set(opened)
    if (!next.delete(id)) next.add(id)
    setOpened(next)
  }

  return (
    // fills what is left of the window, so only the table scrolls
    <section className="flex min-h-[360px] flex-1 flex-col gap-2">
      <ListingFilters listings={listings ?? []} filters={filters} onChange={next => { setFilters(next); setPage(1) }} />
      <p className="text-muted-foreground">
        {listings ? `${rows.length} of ${listings.length} listings. Click a row for details.` : 'Loading listings…'}
      </p>
      {/* the table's own wrapper mustn't scroll, or the column names couldn't stay at the top of this one */}
      <div ref={scroller} className="min-h-0 flex-1 overflow-auto overscroll-contain [&_[data-slot=table-container]]:overflow-visible">
      {/* fixed widths, so opening a row never moves the columns */}
      <Table className="table-fixed">
        <colgroup><col style={{width: '4%'}} />{columns.map(column => <col key={column.name} style={{width: column.width}} />)}</colgroup>
        <TableHeader className="sticky top-0 z-10 bg-background shadow-[0_1px_0_var(--border)]">
          <TableRow className="hover:bg-transparent">
            <TableHead><span className="sr-only">Details</span></TableHead>
            {columns.map(column => (
              <TableHead key={column.name} className="cursor-pointer select-none"
                onClick={() => { setSort({column, direction: sort?.column === column ? (-sort.direction as 1 | -1) : 1}); setPage(1) }}>
                <span className="inline-flex items-center gap-1">
                  {column.name}
                  {sort?.column === column && (sort.direction === 1 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                </span>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {!listings && Array.from({length: 6}, (_, row) => (
            <TableRow key={row}>
              <TableCell />
              {columns.map(column => <TableCell key={column.name}><Skeleton className="h-4 w-3/4" /></TableCell>)}
            </TableRow>
          ))}
          {onPage.map((listing, index) => (
            <Row key={listing.id} listing={listing} striped={index % 2 === 1} open={opened.has(listing.id)} onToggle={() => toggle(listing.id)} />
          ))}
        </TableBody>
      </Table>
      {listings && rows.length === 0 && <p className="py-6 text-center text-muted-foreground">No listings match.</p>}
      {pageCount > 1 && <PageNumbers page={page} count={pageCount} onChange={turnTo} />}
      </div>
    </section>
  )
}

function Row({listing, striped, open, onToggle}: {listing: Listing; striped: boolean; open: boolean; onToggle: () => void}) {
  const highlight = 'bg-blue-600/15 hover:bg-blue-600/15 shadow-[inset_3px_0] shadow-blue-600'

  return (
    <>
      <TableRow data-open={open} onClick={onToggle} className={cn('cursor-pointer hover:bg-foreground/10', striped && 'bg-foreground/[0.04]', open && `border-b-0 has-aria-expanded:bg-blue-600/15 ${highlight}`)}>
        <TableCell className="px-1">
          {/* a real button, so rows open from the keyboard; its click reaches the row */}
          <Button variant="ghost" size="icon-xs" aria-expanded={open} aria-label={`Details for ${listing.title}`}>
            <ChevronRight className={cn('transition-transform duration-300', open && 'rotate-90')} />
          </Button>
        </TableCell>
        {columns.map(column => {
          const value = column.read(listing)
          return (
            <TableCell key={column.name} className={cn('break-words whitespace-normal', value === null && 'text-muted-foreground')}>
              {value === null ? '-' : column.format ? column.format(value as number) : value}
            </TableCell>
          )
        })}
      </TableRow>
      {/* always here, taking no height while closed, so it can animate both ways */}
      <tr className={cn(open && 'border-b bg-muted/60')}>
        <td colSpan={columns.length + 1} className="p-0">
          <Collapsible open={open}>
            <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down [animation-duration:400ms]">
              <div className="px-4 pt-1 pb-4"><ListingDetails listing={listing} /></div>
            </CollapsibleContent>
          </Collapsible>
        </td>
      </tr>
    </>
  )
}
