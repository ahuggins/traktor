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

/** Appends the listings that aren't in the file yet and returns how many were added */
export function saveListings(filepath: string, listings: Listing[]): number {
  const content = existsSync(filepath) ? readFileSync(filepath, 'utf8') : ''
  const saved = new Set(readListings(filepath).map(listing => listing.id))

  const added = listings.filter(listing => !saved.has(listing.id))
  const lineBreak = content && !content.endsWith('\n') ? '\n' : ''
  appendFileSync(filepath, lineBreak + added.map(listing => `${JSON.stringify(listing)}\n`).join(''))
  return added.length
}
