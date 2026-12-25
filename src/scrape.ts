import path from 'node:path'

import {Listing, parseListings} from './parser'
import {Run, runFolder, saveRun} from './runs'
import {recordSkipped} from './skipped'
import {saveListings} from './store'

const cheerio = require('cheerio')

/** The wording of the site's own error page */
export const isSiteError = (text: string) => /unknown error/i.test(text) && /back on track/i.test(text)

export interface Options {
  /** where run folders go */
  directory: string
  /** returns the HTML of a results page */
  load: (url: string, problem?: (message: string | null) => void) => Promise<string>
  log: (message: string) => void
  /** turns the finished .jsonl into the chosen filetype and returns that file's path */
  exportFile?: (jsonlPath: string) => string
  attempts?: number
  pauseMs?: number
}

export const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

function lastPage(source: string): number {
  const href = cheerio.load(source)('.pagination.pagination-md li:last-child > a').attr('href')
  const page = href ? new URL(href, 'https://www.machinerypete.com').searchParams.get('page') : null
  return page ? Number(page) : 1
}

/** Saves each remaining page of a run, updating its record as it goes. Returns the exported file's path */
export async function scrape(run: Run, options: Options): Promise<string> {
  const {directory, exportFile} = options
  const output = path.join(runFolder(directory, run.name), run.output.jsonl)
  run.lastError = null
  run.attention = null
  run.pid = process.pid
  saveRun(directory, run)

  try {
    await savePages(run, output, options)

    const file = exportFile?.(output) ?? output
    if (file !== output) run.output.csv = path.basename(file)
    run.status = 'finished'
    run.pid = null
    run.finishedAt = new Date().toISOString()
    saveRun(directory, run)
    return file
  } catch (error) {
    run.lastError = (error as Error).message
    run.pid = null
    saveRun(directory, run)
    throw error
  }
}

async function savePages(run: Run, output: string, options: Options): Promise<void> {
  const {directory, load, log, attempts = 3, pauseMs = 6000} = options
  const {pages, listings: totals} = run

  while (pages.expected === null || pages.next <= pages.expected) {
    const url = new URL(run.search.url)
    url.searchParams.set('page', String(pages.next))

    let source = ''
    let listings: Listing[] = []
    for (let attempt = 1; listings.length === 0; attempt++) {
      try {
        source = await load(url.href, message => {
          run.attention = message
          saveRun(directory, run)
          log(message ?? 'Carrying on')
        })
        listings = parseListings(source, url.href)
        if (listings.length === 0) throw new Error('no listings on the page')
      } catch (error) {
        const reason = (error as Error).message
        log(`Page ${pages.next}, attempt ${attempt} of ${attempts} failed: ${reason}`)
        // the browser has already waited a long while for this one
        if (attempt >= attempts || (error as Error).name === 'SitePageError') throw new Error(`Stopped at page ${pages.next}: ${reason}`)
        await sleep(pauseMs)
      }
    }

    // a search resumed days later may have grown more pages
    pages.expected = Math.max(pages.expected ?? 1, lastPage(source))
    const {added, skipped} = saveListings(output, listings)
    recordSkipped(directory, run, pages.next, skipped)
    log(`Page ${pages.next} of ${pages.expected}: saved ${added} of ${listings.length} listings`)
    totals.found += listings.length
    totals.saved += added
    run.pageLog ??= []
    run.pageLog.push({page: pages.next, found: listings.length, saved: added, at: new Date().toISOString()})
    pages.completed++
    pages.next++
    saveRun(directory, run)
    if (pages.next <= pages.expected) await sleep(pauseMs)
  }
}
