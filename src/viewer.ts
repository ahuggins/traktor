import {existsSync, readdirSync, readFileSync, statSync} from 'node:fs'
import {createServer, IncomingMessage, Server, ServerResponse} from 'node:http'
import path from 'node:path'

import {exportAs} from './export'
import {findRun, isRunning, Run, runFolder, saveRun} from './runs'
import {readSkipped} from './skipped'
import {readListings} from './store'

const PAGE = path.resolve(__dirname, '../assets/view.html')

/** Starts scraping a run and calls done when it ends, with the reason if it failed. Returns a way to stop it */
export type Launch = (name: string, done: (error: string | null) => void) => () => void

function allRuns(directory: string): Run[] {
  if (!existsSync(directory)) return []

  return readdirSync(directory)
    .flatMap(name => {
      try {
        const run = findRun(directory, name)
        return run?.version === 1 ? [run] : []
      } catch {
        // one damaged record shouldn't hide the other runs
        return []
      }
    })
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
}

function send(response: ServerResponse, status: number, type: string, body: string): void {
  response.writeHead(status, {'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store'})
  response.end(body)
}

/** Writes the run's CSV if there isn't one, or if listings have been saved since it was written */
function updateCsv(folder: string, run: Run): void {
  const jsonl = path.join(folder, run.output.jsonl)
  const csv = path.join(folder, 'listings.csv')
  if (existsSync(jsonl) && (!existsSync(csv) || statSync(csv).mtimeMs < statSync(jsonl).mtimeMs)) exportAs(jsonl, 'csv')
}

const json = (response: ServerResponse, value: unknown) => send(response, 200, 'application/json', JSON.stringify(value))

/** A website over the runs folder, which the app shows. It can also resume and stop runs */
export function createViewer(directory: string, launch: Launch): Server {
  // runs started from the page: they count as running before their record says so
  const started = new Map<string, () => void>()
  const failures = new Map<string, string>()
  const running = (run: Run) => started.has(run.name) || isRunning(run)
  const busy = () => allRuns(directory).some(run => running(run))

  /** Other websites can send requests here, but not with this header unless the server agrees, which it never does */
  const fromOwnPage = ({headers}: IncomingMessage, action: string) =>
    headers['x-traktor'] === action && (!headers.origin || headers.origin === `http://${headers.host}`)

  function resume(run: Run): void {
    failures.delete(run.name)
    let ended = false
    const stop = launch(run.name, error => {
      ended = true
      started.delete(run.name)
      if (error) failures.set(run.name, error)
    })
    if (!ended) started.set(run.name, stop)
  }

  /** False if nothing could be stopped */
  function stop(run: Run): boolean {
    const stopOwn = started.get(run.name)
    if (!stopOwn) return false
    stopOwn()

    started.delete(run.name)
    saveRun(directory, {...run, pid: null, attention: null, lastError: 'Stopped from the website'})
    return true
  }

  return createServer((request, response) => {
    // refuse other host names, so a website can't point its own at this server and read the runs
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(request.headers.host ?? '')) {
      return send(response, 403, 'text/plain', 'Forbidden')
    }

    const {pathname} = new URL(request.url!, 'http://localhost')
    if (pathname === '/') return send(response, 200, 'text/html', readFileSync(PAGE, 'utf8'))
    if (pathname === '/api/runs') return json(response, {
        directory,
        pageVersion: statSync(PAGE).mtimeMs,
        runs: allRuns(directory).map(run => ({
          ...run,
          running: running(run),
          resumeError: failures.get(run.name) ?? null,
          hasCsv: existsSync(path.join(runFolder(directory, run.name), 'listings.csv')),
        })),
      })

    // /api/runs/<name>/listings and /files/<name>/<file>
    const [, first, second, third, fourth] = pathname.split('/')
    const encoded = first === 'api' ? third : second
    // only names that are really in the folder, so an address can't reach other files
    const run = allRuns(directory).find(run => encodeURIComponent(run.name) === encoded)
    if (run && first === 'api' && second === 'runs' && (fourth === 'resume' || fourth === 'stop') && request.method === 'POST') {
      if (!fromOwnPage(request, fourth)) return send(response, 403, 'text/plain', 'Forbidden')

      if (fourth === 'stop') {
        if (!running(run) || !stop(run)) return send(response, 409, 'text/plain', 'That run is not running')
        return send(response, 202, 'text/plain', 'Stopped')
      }

      if (run.status === 'finished') return send(response, 409, 'text/plain', 'That run already finished')
      // one at a time, so the site is never asked for two sets of pages at once
      if (busy()) {
        return send(response, 409, 'text/plain', 'A scrape is already running')
      }

      resume(run)
      return send(response, 202, 'text/plain', 'Started')
    }

    if (run && first === 'api' && second === 'runs' && fourth === 'skipped') {
      return json(response, readSkipped(directory, run.name))
    }

    if (run && first === 'api' && second === 'runs' && fourth === 'listings') {
      return json(response, readListings(path.join(runFolder(directory, run.name), run.output.jsonl)))
    }

    if (run && first === 'files' && (third === 'listings.jsonl' || third === 'listings.csv')) {
      if (third === 'listings.csv') updateCsv(runFolder(directory, run.name), run)
      const file = path.join(runFolder(directory, run.name), third)
      if (existsSync(file)) {
        response.setHeader('content-disposition', `attachment; filename="${run.name}${path.extname(third)}"`)
        return send(response, 200, 'text/plain', readFileSync(file, 'utf8'))
      }
    }

    send(response, 404, 'text/plain', 'Not found')
  })
}
