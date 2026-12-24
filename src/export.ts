import {writeFileSync} from 'node:fs'

import type {Filetype} from './config'
import type {Listing} from './parser'
import {readListings} from './store'

const {createObjectCsvStringifier} = require('csv-writer')

/** One flat row: auction details get their own columns and specs share one cell */
function toRow({auction, specs, other_fields, ...listing}: Listing): Record<string, unknown> {
  const row: Record<string, unknown> = {...listing}
  for (const [name, value] of Object.entries(auction)) row[`auction_${name}`] = value
  row.specs = specs.join('; ')
  row.other_fields = Object.entries(other_fields).map(([name, value]) => `${name}: ${value}`).join('; ')

  // sellers write this text, and a spreadsheet would run a cell starting like this as a formula
  for (const [name, value] of Object.entries(row)) {
    if (typeof value === 'string' && /^[=+\-@]/.test(value)) row[name] = `'${value}`
  }

  return row
}

export function toCsv(listings: Listing[]): string {
  const rows = listings.map(listing => toRow(listing))
  const header = Object.keys(rows[0] ?? {}).map(name => ({id: name, title: name}))
  const csv = createObjectCsvStringifier({header})
  // the leading mark tells Excel the file is UTF-8
  return `\uFEFF${csv.getHeaderString()}${csv.stringifyRecords(rows)}`
}

/** Writes a finished run in the chosen filetype and returns that file's path */
export function exportAs(jsonlPath: string, filetype: Filetype): string {
  if (filetype === 'jsonl') return jsonlPath

  const csvPath = jsonlPath.replace(/\.jsonl$/, '.csv')
  writeFileSync(csvPath, toCsv(readListings(jsonlPath)))
  return csvPath
}
