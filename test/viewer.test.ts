import {expect} from 'chai'
import {spawn, spawnSync} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync, readFileSync, rmSync, utimesSync} from 'node:fs'
import {request, Server} from 'node:http'
import type {AddressInfo} from 'node:net'
import os from 'node:os'
import path from 'node:path'

import {newRun, runFolder, saveRun} from '../src/runs'
import {parseListings} from '../src/parser'
import {saveListings} from '../src/store'
import {createViewer} from '../src/viewer'

const fixture = readFileSync(path.resolve(__dirname, 'fixtures/results-page.html'), 'utf8')

describe('viewer', () => {
  let directory: string
  let server: Server
  const launched: string[] = []
  const stopped: string[] = []
  const run = newRun(new URLSearchParams('category=tractors'))
  let ended: (error: string | null) => void
  const sent: string[] = []

  before(async () => {
    directory = mkdtempSync(path.join(os.tmpdir(), 'traktor-'))
    saveRun(directory, run)
    saveListings(path.join(runFolder(directory, run.name), run.output.jsonl), parseListings(fixture))
    server = createViewer(directory, name => {
      launched.push(name)
      return () => stopped.push(name)
    }, (url, done) => {
      ended = done
      sent.push(url)
      return {pid: undefined, cancel: () => sent.push('cancel')}
    })
    await once(server.listen(0, '127.0.0.1'), 'listening')
  })

  after(() => {
    server.close()
    rmSync(directory, {recursive: true, force: true})
  })

  const get = (address: string, host = 'localhost', method = 'GET', headers: Record<string, string> = {}) =>
    new Promise<{status: number; body: string}>((resolve, reject) => {
      request({port: (server.address() as AddressInfo).port, path: address, method, headers: {host, ...headers}}, response => {
        let body = ''
        response.on('data', chunk => (body += chunk))
        response.on('end', () => resolve({status: response.statusCode!, body}))
      }).on('error', reject).end()
    })

  it('serves the page, the runs and their listings', async () => {
    expect((await get('/')).body).to.contain('Traktor runs')
    expect(JSON.parse((await get('/api/runs')).body).runs[0].name).to.equal(run.name)
    expect(JSON.parse((await get(`/api/runs/${run.name}/listings`)).body)).to.have.length(3)
  })

  it('says a run is running only while its process is alive', async () => {
    const running = async () => JSON.parse((await get('/api/runs')).body).runs[0].running

    saveRun(directory, {...run, pid: process.pid})
    expect(await running()).to.equal(true)

    const ended = spawnSync(process.execPath, ['-e', '']).pid
    saveRun(directory, {...run, pid: ended})
    expect(await running()).to.equal(false)
  })

  it('resumes a run only when the page asks, and only once', async () => {
    saveRun(directory, {...run, pid: null})
    const post = async (headers: Record<string, string>) =>
      (await get(`/api/runs/${run.name}/resume`, 'localhost', 'POST', headers)).status

    expect(await post({})).to.equal(403)
    expect(await post({'x-traktor': 'resume', origin: 'https://example.com'})).to.equal(403)
    expect(launched).to.deep.equal([])

    expect(await post({'x-traktor': 'resume', origin: 'http://localhost'})).to.equal(202)
    expect(await post({'x-traktor': 'resume'})).to.equal(409)
    expect(launched).to.deep.equal([run.name])
    expect(JSON.parse((await get('/api/runs')).body).runs[0].running).to.equal(true)
  })

  const stop = async () =>
    (await get(`/api/runs/${run.name}/stop`, 'localhost', 'POST', {'x-traktor': 'stop'})).status

  it('stops the run it started', async () => {
    expect(await stop()).to.equal(202)
    expect(stopped).to.deep.equal([run.name])
    const [saved] = JSON.parse((await get('/api/runs')).body).runs
    expect(saved).to.include({running: false, lastError: 'Stopped from the website'})
    expect(await stop()).to.equal(409)
  })

  it('stops a scrape started in a terminal, and never another kind of process', async () => {
    const wait = 'setTimeout(() => {}, 10000)'
    const other = spawn(process.execPath, ['-e', wait])
    const scrape = spawn(process.execPath, ['-e', wait, 'bin/run', 'scrape'])
    await Promise.all([once(other, 'spawn'), once(scrape, 'spawn')])

    saveRun(directory, {...run, pid: other.pid!})
    expect(await stop()).to.equal(409)
    expect(other.exitCode ?? other.signalCode).to.equal(null)

    const exited = once(scrape, 'exit')
    saveRun(directory, {...run, pid: scrape.pid!})
    expect(await stop()).to.equal(202)
    await exited
    other.kill()
  })

  it('makes a CSV when one is asked for, and brings it up to date', async () => {
    const folder = runFolder(directory, run.name)
    const csv = path.join(folder, 'listings.csv')
    const hasCsv = async () => JSON.parse((await get('/api/runs')).body).runs[0].hasCsv
    expect(await hasCsv()).to.equal(false)

    const lines = async () => (await get(`/files/${run.name}/listings.csv`)).body.trimEnd().split('\n').length
    expect(await lines()).to.equal(4)
    expect(await hasCsv()).to.equal(true)

    // as though the CSV was written before the latest listing was saved
    saveListings(path.join(folder, run.output.jsonl), [{...parseListings(fixture)[0], id: 'later'}])
    utimesSync(csv, new Date(0), new Date(0))
    expect(await lines()).to.equal(5)
  })

  it('starts a new run from the address of a search, one at a time', async () => {
    saveRun(directory, {...run, pid: null})
    const post = async (action: string, url = '') =>
      (await get(`/api/new-run/${action}?url=${encodeURIComponent(url)}`, 'localhost', 'POST', {'x-traktor': action})).status
    const state = async () => JSON.parse((await get('/api/runs')).body)
    const address = 'https://www.machinerypete.com/auction_results?category=tractors'

    expect((await get('/api/new-run/start', 'localhost', 'POST')).status).to.equal(403)
    expect(await post('start', '--help')).to.equal(400)
    expect(await post('start', address)).to.equal(202)
    expect(await post('start', address)).to.equal(409)
    expect((await state()).starting).to.equal(true)
    expect(await post('cancel')).to.equal(202)
    expect(sent).to.deep.equal([address, 'cancel'])

    expect(await post('start', address)).to.equal(202)
    ended('Google Chrome is needed')
    expect(await state()).to.include({starting: false, startError: 'Google Chrome is needed'})
  })

  it('serves nothing else', async () => {
    expect((await get('/files/..%2F..%2Fetc/passwd')).status).to.equal(404)
    expect((await get(`/files/${run.name}/run.json`)).status).to.equal(404)
    expect((await get('/api/runs', 'example.com')).status).to.equal(403)
  })
})
