import {useCallback, useEffect, useRef, useState} from 'react'

import type {Listing} from '../../src/parser'
import type {Run as Record} from '../../src/runs'
import type {SkippedRecord} from '../../src/skipped'

export type {Listing, SkippedRecord}
export type Run = Record & {running: boolean; resumeError: string | null; hasCsv: boolean}
interface Data {
  runs: Run[]
  directory: string
  /** a new run has been asked for and hasn't appeared yet */
  starting: boolean
  startError: string | null
}
export type Status = 'Finished' | 'Running' | 'Stopped' | 'Interrupted'

export function status(run: Run): Status {
  if (run.status === 'finished') return 'Finished'
  if (run.running) return 'Running'
  return run.lastError ? 'Stopped' : 'Interrupted'
}

export const title = (run: Run) =>
  [run.search.filters.category, run.search.filters.last_category].filter(Boolean).join(' / ') || 'All categories'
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

    let delay = 3000

    async function refresh() {
      try {
        const result = await get('/api/runs')
        if (stopped) return
        // reload when the page's file has been rebuilt
        if (version.current && result.pageVersion !== version.current) return location.reload()
        version.current = result.pageVersion
        setData(result)
        // look more often while a new run is being set up
        delay = result.starting ? 1000 : 3000
        setFailed(false)
      } catch {
        setFailed(true)
      }

      if (!stopped) timer = window.setTimeout(refresh, delay)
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
