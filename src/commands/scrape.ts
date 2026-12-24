import {Args, Command, Flags} from '@oclif/core'

import {closeTab, findTab, loadPage, openTab, tabUrl} from '../chrome'
import {getFiletype, getRunsDirectory} from '../config'
import {exportAs} from '../export'
import {showInFinder} from '../finder'
import {newRun} from '../runs'
import {scrape} from '../scrape'

export default class Scrape extends Command {
  static description = 'Save every page of a search'

  static args = {
    url: Args.string({description: 'Search results address, in quotes. Leave out to use the search open in Chrome'}),
  }

  static flags = {
    tab: Flags.string(),
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(Scrape)

    let params: URLSearchParams
    let tab = flags.tab
    if (args.url) {
      const url = URL.canParse(args.url) ? new URL(args.url) : null
      if (!url || !/(^|\.)machinerypete\.com$/.test(url.hostname) || url.pathname !== '/auction_results') {
        this.error('Give the address of a Machinery Pete auction results page, in quotes')
      }

      params = url.searchParams
    } else {
      tab ??= await findTab()
      params = new URL(await tabUrl(tab)).searchParams
    }

    const run = newRun(params)
    const directory = getRunsDirectory()

    // given an address, work in a new tab and leave the others alone
    const ownTab = tab ? null : await openTab()
    const workTab = tab ?? ownTab!

    let file: string
    try {
      file = await scrape(run, {
        directory,
        load: url => loadPage(url, workTab),
        log: message => this.log(message),
        exportFile: jsonl => exportAs(jsonl, getFiletype()),
      })
    } catch (error) {
      this.error(`${(error as Error).message}\nRun "traktor resume" to carry on from there`)
    }

    // after a failure the tab stays open, to show what went wrong
    if (ownTab) await closeTab(ownTab)
    this.log(`Finished: ${file}`)
    showInFinder(file)
  }
}
