import {expect} from 'chai'
import {mkdtempSync, readFileSync, rmSync} from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import {isSiteError} from '../src/browser'
import {findRun, newRun, unfinishedRuns} from '../src/runs'
import {scrape} from '../src/scrape'
import {readSkipped} from '../src/skipped'

const fixture = readFileSync(path.resolve(__dirname, 'fixtures/results-page.html'), 'utf8')
const pagination = '<ul class="pagination pagination-md"><li><a href="/auction_results?page=3">Last</a></li></ul>'

describe('scrape', () => {
  let directory: string
  let requested: string[]

  beforeEach(() => {
    directory = mkdtempSync(path.join(os.tmpdir(), 'traktor-'))
    requested = []
  })

  afterEach(() => rmSync(directory, {recursive: true, force: true}))

  const run = () => newRun(new URLSearchParams('category=tractors&page=4'), new Date(2026, 0, 5, 9, 5, 3))
  const name = '2026-01-05_09-05-03_tractors'
  const options = (failOn?: string) => ({
    directory,
    log() {},
    pauseMs: 0,
    async load(url: string) {
      const page = new URL(url).searchParams.get('page')!
      requested.push(page)
      return page === failOn ? '<html></html>' : fixture + pagination
    },
  })

  it('keeps its place when a page fails, then carries on from it', async () => {
    const error = await scrape(run(), options('2')).then(() => null, (error: Error) => error)

    expect(error?.message).to.match(/Stopped at page 2/)
    expect(requested).to.deep.equal(['1', '2', '2', '2'])
    const [unfinished] = unfinishedRuns(directory)
    expect(unfinished.pages).to.deep.equal({expected: 3, completed: 1, next: 2})
    expect(unfinished.lastError).to.match(/Stopped at page 2/)
    expect(unfinished.search.filters).to.deep.equal({category: 'tractors', limit: '72'})

    requested = []
    await scrape(unfinished, options())

    expect(requested).to.deep.equal(['2', '3'])
    expect(unfinishedRuns(directory)).to.have.length(0)
    const finished = findRun(directory, name)!
    expect(finished).to.include({status: 'finished', lastError: null})
    expect(finished.output).to.deep.equal({jsonl: 'listings.jsonl', csv: null})
    expect(finished.pageLog!.map(({page, found, saved}) => [page, found, saved])).to.deep.equal([[1, 3, 3], [2, 3, 0], [3, 3, 0]])
    const skipped = readSkipped(directory, name)
    expect(skipped.map(({page, first_page, differences}) => [page, first_page, differences.length]))
      .to.deep.equal([[2, 1, 0], [2, 1, 0], [2, 1, 0], [3, 1, 0], [3, 1, 0], [3, 1, 0]])
    expect(finished.listings).to.deep.equal({found: 9, saved: 3})
    expect(readFileSync(path.join(directory, name, 'listings.jsonl'), 'utf8').trimEnd().split('\n')).to.have.length(3)
  })

  it('records when the user is needed, and does not retry a page the browser gave up on', async () => {
    const seen: Array<null | string | undefined> = []
    const error = await scrape(run(), {
      ...options(),
      async load(url, problem) {
        requested.push(url)
        problem!('Refresh the page')
        seen.push(findRun(directory, name)!.attention)
        problem!(null)
        seen.push(findRun(directory, name)!.attention)
        throw Object.assign(new Error('kept showing its error page'), {name: 'SitePageError'})
      },
    }).then(() => null, (error: Error) => error)

    expect(seen).to.deep.equal(['Refresh the page', null])
    expect(requested).to.have.length(1)
    expect(error?.message).to.match(/kept showing its error page/)
  })

  it('knows the error page by its wording', () => {
    expect(isSiteError('Sorry, an unknown error occurred. Let us get you back on track')).to.equal(true)
    expect(isSiteError('2012 John Deere, unknown hours')).to.equal(false)
  })
})
