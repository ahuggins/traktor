import {useCallback, useEffect, useRef, useState} from 'react'

import type {Listing} from '../../src/parser'
import type {Run as Record} from '../../src/runs'
import type {SkippedRecord} from '../../src/skipped'

export type {Listing, SkippedRecord}
export type Run = Record & {running: boolean; resumeError: string | null; hasCsv: boolean}
interface Data {
  runs: Run[]
  directory: string
}
export type Status = 'Finished' | 'Running' | 'Stopped' | 'Interrupted'

export function status(run: Run): Status {
  if (run.status === 'finished') return 'Finished'
  if (run.running) return 'Running'
  return run.lastError ? 'Stopped' : 'Interrupted'
}

/** "row-crop" -> "Row Crop", "100-174-hp" -> "100–174 HP", "300-hp" -> "300+ HP" */
function readable(value: string): string {
  const power = value.match(/^(\d+)(?:-(\d+))?-hp$/i)
  if (power) return power[2] ? `${power[1]}–${power[2]} HP` : `${power[1]}+ HP`
  return value.replace(/[-_]+/g, ' ').replace(/\b[a-z]/g, letter => letter.toUpperCase())
}

/** The name the user gave the run, or else what was searched for */
export const title = (run: Run): string => run.label || searched(run)

/** The make and model, or failing those the category */
function searched({search: {filters}}: Run): string {
  const machine = [filters.make_name, filters.model_name].filter(Boolean).join(' ')
  const kind = filters.last_category ? readable(filters.last_category) : ''
  if (machine) return [machine, kind].filter(Boolean).join(', ')

  const category = filters.category ? readable(filters.category) : ''
  if (kind) return [kind, category.toLowerCase()].filter(Boolean).join(' ')
  return category ? `All ${category.toLowerCase()}` : 'All categories'
}

/** A "from to" pair of filters in words, or null if neither end was set */
function range(filters: {[name: string]: string}, name: string, format: (value: string) => string = value => value) {
  const from = filters[`${name}[min]`], to = filters[`${name}[max]`]
  if (from && to) return from === to ? format(from) : `${format(from)}–${format(to)}`
  if (from) return `${format(from)} or more`
  return to ? `up to ${format(to)}` : null
}

const amount = (value: string) => Number(value.replace(/[$,]/g, '')).toLocaleString()

/** The rest of the filters, which tell apart runs with the same title */
export function filterSummary(run: Run): string {
  const {filters} = run.search
  const hours = range(filters, 'hours', amount)
  const sold = range(filters, 'sale_date')
  return [
    // a name of the user's own may not say what was searched for
    run.label && searched(run),
    range(filters, 'year'),
    range(filters, 'price', value => `$${amount(value)}`),
    hours && `${hours} hours`,
    sold && `sold ${sold}`,
    filters.sale_type && readable(filters.sale_type),
    filters.old_location_str,
    filters.country,
  ].filter(Boolean).join(' · ')
}

/** "today", "yesterday" or "Dec 24" */
export function day(value: string): string {
  const date = new Date(value)
  const ago = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(value).setHours(0, 0, 0, 0)) / 86_400_000)
  if (ago === 0) return 'today'
  if (ago === 1) return 'yesterday'
  const year = date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric'
  return date.toLocaleDateString(undefined, {month: 'short', day: 'numeric', year})
}
export const when = (value: string | null) => (value ? new Date(value).toLocaleString() : 'not yet')
/** "Dec 24, 12:48 PM" */
export const shortWhen = (value: string) =>
  new Date(value).toLocaleString(undefined, {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'})
export const pages = (run: Run) => `${run.pages.completed} of ${run.pages.expected ?? '?'}`
/** only web addresses become links */
export const webLink = (address: string | null) => (address && /^https?:/.test(address) ? address : null)

async function get(address: string) {
  const response = await fetch(address)
  if (!response.ok) throw new Error(String(response.status))
  return response.json()
}

/** Every run in the folder, read again every few seconds */
export function useRuns() {
  const [data, setData] = useState<Data | null>(null)
  const [failed, setFailed] = useState(false)
  const [asked, setAsked] = useState(0)
  const version = useRef<number>(undefined)

  useEffect(() => {
    let timer: number
    let stopped = false

    async function refresh() {
      try {
        const result = await get('/api/runs')
        if (stopped) return
        // reload when the page's file has been rebuilt
        if (version.current && result.pageVersion !== version.current) return location.reload()
        version.current = result.pageVersion
        setData(result)
        setFailed(false)
      } catch {
        setFailed(true)
      }

      if (!stopped) timer = window.setTimeout(refresh, 3000)
    }

    refresh()
    return () => {
      stopped = true
      window.clearTimeout(timer)
    }
  }, [asked])

  /** reads again now, rather than at the next turn */
  const reload = useCallback(() => setAsked(count => count + 1), [])

  return {data, failed, reload}
}

/** A run's listings, read again only when the run has changed. null until first read */
export function useListings(run: Run) {
  const [listings, setListings] = useState<Listing[] | null>(null)

  useEffect(() => {
    let stale = false
    get(`/api/runs/${encodeURIComponent(run.name)}/listings`).then(
      result => stale || setListings(result),
      () => {},
    )
    return () => {
      stale = true
    }
  }, [run.name, run.updatedAt])

  return listings
}

/** The listings a run left out, read again only when the run has changed */
export function useSkipped(run: Run) {
  const [skipped, setSkipped] = useState<SkippedRecord[] | null>(null)

  useEffect(() => {
    let stale = false
    get(`/api/runs/${encodeURIComponent(run.name)}/skipped`).then(
      result => stale || setSkipped(result),
      () => {},
    )
    return () => {
      stale = true
    }
  }, [run.name, run.updatedAt])

  return skipped
}
