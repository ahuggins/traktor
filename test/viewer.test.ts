import {expect} from 'chai'
import {spawnSync} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync, readFileSync, rmSync} from 'node:fs'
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
  const run = newRun(new URLSearchParams('category=tractors'))

  before(async () => {
    directory = mkdtempSync(path.join(os.tmpdir(), 'traktor-'))
    saveRun(directory, run)
    saveListings(path.join(runFolder(directory, run.name), run.output.jsonl), parseListings(fixture))
    server = createViewer(directory)
    await once(server.listen(0, '127.0.0.1'), 'listening')
  })

  after(() => {
    server.close()
    rmSync(directory, {recursive: true, force: true})
  })

  const get = (address: string, host = 'localhost') =>
    new Promise<{status: number; body: string}>((resolve, reject) => {
      request({port: (server.address() as AddressInfo).port, path: address, headers: {host}}, response => {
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

  it('serves nothing else', async () => {
    expect((await get('/files/..%2F..%2Fetc/passwd')).status).to.equal(404)
    expect((await get(`/files/${run.name}/run.json`)).status).to.equal(404)
    expect((await get('/api/runs', 'example.com')).status).to.equal(403)
  })
})
