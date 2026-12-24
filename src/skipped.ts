import {appendFileSync, existsSync, readFileSync} from 'node:fs'
import path from 'node:path'

import type {Listing} from './parser'
import {Run, runFolder} from './runs'
import type {Skipped} from './store'

/** Why one listing was left out, kept in the run's folder */
export interface SkippedRecord {
  page: number
  /** the page the matching sale was saved from, when the page log goes back that far */
  first_page: number | null
  matched_on: string
  /** what isn't the same as the saved sale; empty means it is a plain repeat */
  differences: Array<{field: string; saved: unknown; skipped: unknown}>
  listing: Listing
}

const FIELDS: Array<[string, (listing: Listing) => unknown]> = [
  ['title', l => l.title],
  ['price', l => l.price_text],
  ['hours', l => l.hours],
  ['condition', l => l.condition],
  ['serial number', l => l.serial_number],
  ['sold date', l => l.sold_date],
  ['location', l => l.auction.location],
  ['auction', l => l.auction.event_id],
  ['auction house', l => l.auction.house],
  ['specs', l => l.raw_spec],
]

/** The file is written in page order, so a sale's position in it says which page gave it */
function pageOf(run: Run, index: number): number | null {
  const log = run.pageLog ?? []
  // sales saved before the page log began
  let end = run.listings.saved - log.reduce((total, entry) => total + entry.saved, 0)
  if (index < end) return null
  for (const entry of log) {
    end += entry.saved
    if (index < end) return entry.page
  }

  return null
}

const file = (directory: string, name: string) => path.join(runFolder(directory, name), 'skipped.jsonl')

/** Call before this page is added to the run's totals and page log */
export function recordSkipped(directory: string, run: Run, page: number, skipped: Skipped[]): void {
  const records = skipped.map(({listing, original, index}): SkippedRecord => ({
    page,
    first_page: pageOf(run, index),
    matched_on: listing.serial_number ? 'same serial number and sale date' : 'same auction, title, price and specs',
    differences: FIELDS
      .map(([field, read]) => ({field, saved: read(original), skipped: read(listing)}))
      .filter(difference => difference.saved !== difference.skipped),
    listing,
  }))
  if (records.length > 0) appendFileSync(file(directory, run.name), records.map(record => `${JSON.stringify(record)}\n`).join(''))
}

export function readSkipped(directory: string, name: string): SkippedRecord[] {
  if (!existsSync(file(directory, name))) return []

  return readFileSync(file(directory, name), 'utf8').split('\n').filter(Boolean).flatMap(line => {
    try {
      return [JSON.parse(line) as SkippedRecord]
    } catch {
      // a crash mid-write can leave half a line
      return []
    }
  })
}
