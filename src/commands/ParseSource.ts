import {Command, Flags} from '@oclif/core'
import {appendFileSync, existsSync, readFileSync} from 'node:fs'
import path from 'node:path'

import {parseListings} from '../parser'

export default class ParseSource extends Command {
  static description = 'Parse source sent to it'

  static flags = {
    source: Flags.string(),
    file: Flags.string(),
    url: Flags.string(),
  }

  public async run(): Promise<void> {
    const {flags} = await this.parse(ParseSource)

    const filename = flags.file?.endsWith('.jsonl') ? flags.file : `${flags.file}.jsonl`
    const filepath = path.resolve(__dirname, '../..', filename)

    const listings = parseListings(flags.source!, flags.url)
    if (listings.length === 0) {
      this.warn(`No listings found on ${flags.url ?? 'the page'}`)
      return
    }

    // Skip sales an earlier page or run already saved
    const saved = new Set(
      existsSync(filepath)
        ? readFileSync(filepath, 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line).id)
        : [],
    )
    const added = listings.filter(listing => !saved.has(listing.id))

    appendFileSync(filepath, added.map(listing => `${JSON.stringify(listing)}\n`).join(''))
    this.log(`Saved ${added.length} of ${listings.length} listings to ${filename}`)
  }
}
