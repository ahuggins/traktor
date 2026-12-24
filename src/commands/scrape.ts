import {Args, Command} from '@oclif/core'

import {openBrowser} from '../browser'
import {getFiletype, getRunsDirectory} from '../config'
import {exportAs} from '../export'
import {showInFinder} from '../finder'
import {prompt} from '../prompt'
import {newRun} from '../runs'
import {scrape} from '../scrape'

export default class Scrape extends Command {
  static description = 'Save every page of a search'

  static args = {
    url: Args.string({description: 'Search results address, in quotes. Leave out to set up the search in a browser window'}),
  }

  public async run(): Promise<void> {
    const {args} = await this.parse(Scrape)
    if (args.url && !searchParams(args.url)) {
      this.error('Give the address of a Machinery Pete auction results page, in quotes')
    }

    const browser = await openBrowser()
    let params = args.url ? searchParams(args.url) : null
    if (!params) {
      await browser.show('https://www.machinerypete.com/auction_results')
      await prompt('Set up your search in the window that opened, then press Enter here')
      params = searchParams(browser.address())
      if (!params) {
        await browser.close()
        this.error('That window is not on a page of auction results')
      }
    }

    const run = newRun(params)
    const directory = getRunsDirectory()

    let file: string
    try {
      file = await scrape(run, {
        directory,
        load: browser.load,
        log: message => this.log(message),
        exportFile: jsonl => exportAs(jsonl, getFiletype()),
      })
    } catch (error) {
      await browser.close()
      this.error(`${(error as Error).message}\nRun "traktor resume" to carry on from there`)
    }

    await browser.close()
    this.log(`Finished: ${file}`)
    showInFinder(file)
  }
}

/** The search filters in a results page address, or null if it isn't one */
function searchParams(address: string): URLSearchParams | null {
  const url = URL.canParse(address) ? new URL(address) : null
  const valid = url && /(^|\.)machinerypete\.com$/.test(url.hostname) && url.pathname === '/auction_results'
  return valid ? url.searchParams : null
}
