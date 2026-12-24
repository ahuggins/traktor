import {ArrowUpRight} from 'lucide-react'
import type {ReactNode} from 'react'

import {Button} from '@/components/ui/button'
import {Card} from '@/components/ui/card'
import {Tabs, TabsContent, TabsList, TabsTrigger} from '@/components/ui/tabs'
import {Listing, webLink} from '@/runs'

/** What an opened row shows: the facts and specs, or the raw JSON */
export function ListingDetails({listing}: {listing: Listing}) {
  const facts: Array<[string, string | null | undefined]> = [
    ['Serial number', listing.serial_number],
    ['Price as listed', listing.price_text],
    ['Category', [listing.category, listing.subcategory].filter(Boolean).join(' / ')],
    ['Auction type', listing.auction.type],
    ['Items in auction', listing.auction.item_count?.toLocaleString()],
    ['Phone', listing.auction.phone],
    ...Object.entries(listing.other_fields),
  ]

  return (
    <Card className="gap-0 px-5 py-4">
      <Tabs defaultValue="details" className="gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
          <TabsList>
            <TabsTrigger value="details" className="px-4">Details</TabsTrigger>
            <TabsTrigger value="json" className="px-4">JSON</TabsTrigger>
          </TabsList>
          <div>
            <External address={listing.auction.event_url}>Auction event</External>
            <External address={listing.auction.map_url}>Map</External>
          </div>
        </div>

        <TabsContent value="details" className="space-y-5">
          <dl className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-x-5 gap-y-3.5">
            {facts.map(([name, value]) => (
              <div key={name}>
                <dt className="text-[11px] tracking-wider text-muted-foreground uppercase">{name}</dt>
                <dd className={value ? 'text-[15px] break-words' : 'text-muted-foreground'}>{value || 'Not listed'}</dd>
              </div>
            ))}
          </dl>
          <div>
            <h3 className="mb-1 font-semibold">Specs <span className="text-muted-foreground">{listing.specs.length}</span></h3>
            {listing.specs.length === 0 && <p className="text-muted-foreground">No specs listed</p>}
            <ul className="columns-[240px_3] gap-7">
              {listing.specs.map((spec, index) => <li key={index} className="break-inside-avoid border-b py-1.5">{spec}</li>)}
            </ul>
          </div>
        </TabsContent>

        <TabsContent value="json"><Json value={listing} /></TabsContent>
      </Tabs>
    </Card>
  )
}

function External({address, children}: {address: string | null; children: ReactNode}) {
  const href = webLink(address)
  if (!href) return null

  return (
    <Button asChild variant="link" size="sm">
      <a href={href} target="_blank" rel="noreferrer">{children}<ArrowUpRight /></a>
    </Button>
  )
}

const TOKEN = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|-?\d+(\.\d+)?([eE][+-]?\d+)?/g

/** Coloured JSON. Each token is its own element, so no listing text is ever read as HTML */
function Json({value}: {value: unknown}) {
  const text = JSON.stringify(value, null, 2)
  const parts: ReactNode[] = []
  let end = 0
  for (const match of text.matchAll(TOKEN)) {
    const [found, string, colon, word] = match
    const colour = string
      ? colon ? 'text-purple-700 dark:text-purple-300' : 'text-green-800 dark:text-green-300'
      : word ? 'text-orange-700 dark:text-orange-300' : 'text-blue-700 dark:text-blue-300'
    parts.push(text.slice(end, match.index), <span key={match.index} className={colour}>{string ?? found}</span>, colon ?? '')
    end = match.index + found.length
  }

  return <pre className="rounded-lg bg-muted px-4 py-3 text-xs break-words whitespace-pre-wrap">{parts}{text.slice(end)}</pre>
}
