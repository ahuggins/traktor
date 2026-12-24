import {Args, Command, Flags} from '@oclif/core'
import {readFileSync} from 'node:fs'

import {parseListings} from '../parser'

const cheerio = require('cheerio')

export default class Preview extends Command {
  static description = 'Show what the parser reads from a saved results page, without writing a file'

  static args = {
    file: Args.string({description: 'Path to a saved .html results page', required: true}),
  }

  static flags = {
    field: Flags.string({description: 'Only show fields whose name contains this, e.g. event'}),
    limit: Flags.integer({default: 3, description: 'How many listings to show', min: 1}),
    html: Flags.boolean({description: 'Also show the HTML of each listing'}),
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(Preview)

    const source = readFileSync(args.file, 'utf8')
    const listings = parseListings(source)
    const $ = cheerio.load(source)
    const elements = $('.listing-wrapper')

    this.log(`Found ${listings.length} listings, showing ${Math.min(flags.limit, listings.length)}`)

    for (const [index, listing] of listings.slice(0, flags.limit).entries()) {
      this.log(`\n--- Listing ${index + 1} ---`)

      // show nested auction details as auction.location, auction.house, ...
      const {auction, ...rest} = listing
      const all: Record<string, unknown> = {...rest}
      for (const [name, value] of Object.entries(auction)) all[`auction.${name}`] = value

      const fields = Object.entries(all).filter(([name]) => name.includes(flags.field ?? ''))
      if (fields.length === 0) {
        this.error(`No field name contains "${flags.field}". Fields: ${Object.keys(all).join(', ')}`)
      }

      // JSON.stringify makes stray spaces and line breaks visible
      for (const [name, value] of fields) this.log(`${name}: ${JSON.stringify(value)}`)

      if (flags.html) this.log(`\n${$.html(elements.eq(index))}`)
    }
  }
}
