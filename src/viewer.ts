import {existsSync, readdirSync, readFileSync, statSync} from 'node:fs'
import {createServer, Server, ServerResponse} from 'node:http'
import path from 'node:path'

import {findRun, isRunning, Run, runFolder} from './runs'
import {readListings} from './store'

const PAGE = path.resolve(__dirname, '../assets/view.html')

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

const json = (response: ServerResponse, value: unknown) => send(response, 200, 'application/json', JSON.stringify(value))

/** A read-only website over the runs folder */
export function createViewer(directory: string): Server {
  return createServer((request, response) => {
    // refuse other host names, so a website can't point its own at this server and read the runs
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(request.headers.host ?? '')) {
      return send(response, 403, 'text/plain', 'Forbidden')
    }

    const {pathname} = new URL(request.url!, 'http://localhost')
    if (pathname === '/') return send(response, 200, 'text/html', readFileSync(PAGE, 'utf8'))
    if (pathname === '/api/runs') return json(response, {directory, pageVersion: statSync(PAGE).mtimeMs, runs: allRuns(directory).map(run => ({...run, running: isRunning(run)}))})

    // /api/runs/<name>/listings and /files/<name>/<file>
    const [, first, second, third, fourth] = pathname.split('/')
    const encoded = first === 'api' ? third : second
    // only names that are really in the folder, so an address can't reach other files
    const run = allRuns(directory).find(run => encodeURIComponent(run.name) === encoded)
    if (run && first === 'api' && second === 'runs' && fourth === 'listings') {
      return json(response, readListings(path.join(runFolder(directory, run.name), run.output.jsonl)))
    }

    if (run && first === 'files' && (third === 'listings.jsonl' || third === 'listings.csv')) {
      const file = path.join(runFolder(directory, run.name), third)
      if (existsSync(file)) {
        response.setHeader('content-disposition', `attachment; filename="${run.name}${path.extname(third)}"`)
        return send(response, 200, 'text/plain', readFileSync(file, 'utf8'))
      }
    }

    send(response, 404, 'text/plain', 'Not found')
  })
}
