import {expect} from 'chai'
import {mkdtempSync, readFileSync, rmSync} from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import {getFiletype, getRunsDirectory, getTheme, setFiletype, setRunsDirectory, setTheme} from '../src/config'
import {exportAs} from '../src/export'
import {parseListings} from '../src/parser'
import {saveListings} from '../src/store'

const fixture = readFileSync(path.resolve(__dirname, 'fixtures/results-page.html'), 'utf8')

describe('filetype', () => {
  let directory: string

  beforeEach(() => {
    directory = mkdtempSync(path.join(os.tmpdir(), 'traktor-'))
  })

  afterEach(() => rmSync(directory, {recursive: true, force: true}))

  it('remembers the choice, starting with jsonl', () => {
    expect(getFiletype(directory)).to.equal('jsonl')
    setFiletype('csv', directory)
    expect(getFiletype(directory)).to.equal('csv')
  })

  it('follows the system theme until one is chosen', () => {
    expect(getTheme(directory)).to.equal('system')
    setTheme('dark', directory)
    expect(getTheme(directory)).to.equal('dark')
  })

  it('keeps one setting when the other changes', () => {
    setRunsDirectory('/somewhere', directory)
    setFiletype('csv', directory)
    expect(getRunsDirectory(directory)).to.equal('/somewhere')
    expect(getFiletype(directory)).to.equal('csv')
  })

  it('writes a csv with a row for each listing', () => {
    const jsonl = path.join(directory, 'test.jsonl')
    const listings = parseListings(fixture)
    listings[0].title = '=1+1'
    saveListings(jsonl, listings)

    const csv = readFileSync(exportAs(jsonl, 'csv'), 'utf8')
    const lines = csv.trimEnd().split('\n')

    expect(lines).to.have.length(4)
    expect(lines[0]).to.contain('title').and.contain('auction_location')
    expect(lines[1]).to.contain("'=1+1").and.contain('"Knox City, MO 63446"')
  })
})
