import {X} from 'lucide-react'

import {Button} from '@/components/ui/button'
import {Input} from '@/components/ui/input'
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from '@/components/ui/select'
import {Listing} from '@/runs'

export interface Filters {
  words: string
  condition: string
  year: string
  missing: string
}

export const NO_FILTERS: Filters = {words: '', condition: 'all', year: 'all', missing: 'all'}

const MISSING: Record<string, (listing: Listing) => boolean> = {
  anything: l => l.price === null || l.hours === null || l.serial_number === null,
  price: l => l.price === null,
  hours: l => l.hours === null,
  serial: l => l.serial_number === null,
}

export function matches(listing: Listing, {words, condition, year, missing}: Filters): boolean {
  const text = [listing.title, listing.auction.location, listing.auction.house, listing.serial_number].join(' ').toLowerCase()
  return (
    text.includes(words.toLowerCase()) &&
    (condition === 'all' || listing.condition === condition) &&
    (year === 'all' || String(listing.year) === year) &&
    (missing === 'all' || MISSING[missing](listing))
  )
}

interface Props {
  listings: Listing[]
  filters: Filters
  onChange: (filters: Filters) => void
}

export function ListingFilters({listings, filters, onChange}: Props) {
  // only offer what this run actually holds
  const distinct = (read: (listing: Listing) => string | number | null) =>
    [...new Set(listings.map(read).filter(value => value !== null).map(String))].sort()
  const set = (change: Partial<Filters>) => onChange({...filters, ...change})

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input type="search" aria-label="Search listings" placeholder="Search title, location, serial" className="w-64"
        value={filters.words} onChange={event => set({words: event.target.value})} />
      <Choice label="Condition" all="Any condition" value={filters.condition}
        options={distinct(l => l.condition).map(value => [value, value])} onChange={condition => set({condition})} />
      <Choice label="Year" all="Any year" value={filters.year}
        options={distinct(l => l.year).reverse().map(value => [value, value])} onChange={year => set({year})} />
      <Choice label="Missing data" all="Missing or not" value={filters.missing}
        options={[['anything', 'Missing anything'], ['price', 'No price'], ['hours', 'No hours'], ['serial', 'No serial']]}
        onChange={missing => set({missing})} />
      {Object.entries(filters).some(([name, value]) => value !== NO_FILTERS[name as keyof Filters]) && (
        <Button variant="ghost" size="sm" onClick={() => onChange(NO_FILTERS)}><X />Clear</Button>
      )}
    </div>
  )
}

interface ChoiceProps {
  label: string
  all: string
  value: string
  options: string[][]
  onChange: (value: string) => void
}

function Choice({label, all, value, options, onChange}: ChoiceProps) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label}><SelectValue /></SelectTrigger>
      <SelectContent position="popper">
        <SelectItem value="all">{all}</SelectItem>
        {options.map(([option, text]) => <SelectItem key={option} value={option}>{text}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}
