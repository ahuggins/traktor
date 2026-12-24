import {Command, Flags} from '@oclif/core'
import path from 'node:path'

import {parseListings} from '../parser'
import {saveListings} from '../store'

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

    const {added} = saveListings(filepath, listings)
    this.log(`Saved ${added} of ${listings.length} listings to ${filename}`)
  }
}
