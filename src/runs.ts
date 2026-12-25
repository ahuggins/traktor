import {existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs'
import path from 'node:path'

/** The record of one scrape, kept beside its export for resuming and for looking back at */
export interface Run {
  /** the layout of this file, to be raised if it changes */
  version: 1
  /** also the name of the run's folder */
  name: string
  /** what the user has called the run, if anything */
  label?: string
  status: 'incomplete' | 'finished'
  search: {url: string; filters: Record<string, string>}
  startedAt: string
  updatedAt: string
  finishedAt: string | null
  pages: {expected: number | null; completed: number; next: number}
  listings: {found: number; saved: number}
  /** what each page gave; missing or partial for runs started before this was recorded */
  pageLog?: Array<{page: number; found: number; saved: number; at: string}>
  /** file names inside the run's folder */
  output: {jsonl: string; csv: string | null}
  lastError: string | null
  /** something the user needs to do before the scrape can carry on */
  attention?: string | null
  /** the process scraping this run, if one is */
  pid: number | null
}

/** The start time, plus the category searched: 2026-12-24_12-25-51_tractors */
function runName(filters: URLSearchParams, date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  const day = [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-')
  const time = [date.getHours(), date.getMinutes(), date.getSeconds()].map(value => pad(value)).join('-')
  const category = [filters.get('category'), filters.get('last_category')]
    .map(value => value?.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''))
  return [day, time, ...category].filter(Boolean).join('_')
}

/** params are the search filters, as found in a results page address */
export function newRun(params: URLSearchParams, date = new Date()): Run {
  const filters = new URLSearchParams(params)
  filters.set('limit', '72')
  filters.delete('page')
  const now = date.toISOString()

  return {
    version: 1,
    name: runName(filters, date),
    status: 'incomplete',
    search: {
      url: `https://www.machinerypete.com/auction_results?${filters}`,
      filters: Object.fromEntries(filters),
    },
    startedAt: now,
    updatedAt: now,
    finishedAt: null,
    pages: {expected: null, completed: 0, next: 1},
    listings: {found: 0, saved: 0},
    pageLog: [],
    output: {jsonl: 'listings.jsonl', csv: null},
    lastError: null,
    pid: null,
  }
}

/** Each run has its own folder, holding its record and exports */
export const runFolder = (directory: string, name: string) => path.join(directory, name)

const recordPath = (directory: string, name: string) => path.join(runFolder(directory, name), 'run.json')

export function saveRun(directory: string, run: Run): void {
  run.updatedAt = new Date().toISOString()
  mkdirSync(runFolder(directory, run.name), {recursive: true})
  const file = recordPath(directory, run.name)
  // write then rename, so a crash can't leave a half-written file
  writeFileSync(`${file}.tmp`, `${JSON.stringify(run, null, 2)}\n`)
  renameSync(`${file}.tmp`, file)
}

/** Whether a scrape is working on this run now, which stays true only while its process exists */
export function isRunning({pid}: Run): boolean {
  if (!pid) return false
  try {
    process.kill(pid, 0) // signal 0 only checks that the process is there
    return true
  } catch {
    return false
  }
}

export function findRun(directory: string, name: string): Run | null {
  const file = recordPath(directory, path.basename(name))
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null
}

/** Runs that didn't finish and aren't being scraped now, the most recently worked on first */
export function unfinishedRuns(directory: string): Run[] {
  if (!existsSync(directory)) return []

  return readdirSync(directory)
    .map(name => findRun(directory, name))
    .filter((run): run is Run => run?.status === 'incomplete' && !isRunning(run))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}
