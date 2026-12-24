import {appendFileSync, existsSync, readFileSync} from 'node:fs'

import type {Listing} from './parser'

/** The listings saved in a file */
export function readListings(filepath: string): Listing[] {
  if (!existsSync(filepath)) return []

  return readFileSync(filepath, 'utf8').split('\n').filter(Boolean).flatMap(line => {
    try {
      return [JSON.parse(line) as Listing]
    } catch {
      // a crash mid-write can leave half a line; that sale gets saved again
      return []
    }
  })
}

/** A listing that wasn't saved because it matched one already in the file */
export interface Skipped {
  listing: Listing
  /** the saved one it matched, and where that is in the file */
  original: Listing
  index: number
}

/** Appends the listings that aren't in the file yet, and reports the ones that were */
export function saveListings(filepath: string, listings: Listing[]): {added: number; skipped: Skipped[]} {
  const content = existsSync(filepath) ? readFileSync(filepath, 'utf8') : ''
  const saved = new Map(readListings(filepath).map((original, index) => [original.id, {original, index}]))

  const added = listings.filter(listing => !saved.has(listing.id))
  const skipped = listings.flatMap(listing => {
    const match = saved.get(listing.id)
    return match ? [{listing, ...match}] : []
  })
  const lineBreak = content && !content.endsWith('\n') ? '\n' : ''
  appendFileSync(filepath, lineBreak + added.map(listing => `${JSON.stringify(listing)}\n`).join(''))
  return {added: added.length, skipped}
}
