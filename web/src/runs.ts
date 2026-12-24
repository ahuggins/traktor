import {useEffect, useState} from 'react'

import type {Listing} from '../../src/parser'
import type {Run as Record} from '../../src/runs'
import type {SkippedRecord} from '../../src/skipped'

export type {Listing, SkippedRecord}
export type Run = Record & {running: boolean; resumeError: string | null; hasCsv: boolean}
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
  const [data, setData] = useState<{runs: Run[]; directory: string} | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let timer: number
    let stopped = false
    let version: number | undefined

    async function refresh() {
      try {
        const result = await get('/api/runs')
        if (stopped) return
        // reload when the page's file has been rebuilt
        if (version && result.pageVersion !== version) return location.reload()
        version = result.pageVersion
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
  }, [])

  return {data, failed}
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
