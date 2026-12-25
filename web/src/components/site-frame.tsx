import {ArrowLeft, LoaderCircle, Play, RotateCw} from 'lucide-react'
import {type ReactNode, useEffect, useRef, useState} from 'react'

import {Alert, AlertDescription, AlertTitle} from '@/components/ui/alert'
import {Button} from '@/components/ui/button'
import {desktop, type SiteState, type Target} from '@/desktop'

import {isUnfiltered} from '../../../src/search'

/** Machinery Pete inside the app. The app lays the real page over the empty box here */
export function SiteFrame({target, children}: {target: Target; children?: ReactNode}) {
  const box = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<SiteState | null>(null)
  const {run, url} = target

  useEffect(() => desktop.onState(setState), [])

  // follow the box as the page around it moves or changes size
  useEffect(() => {
    let frame: number
    let last = ''
    function follow() {
      const {x, y, width, height} = box.current!.getBoundingClientRect()
      const now = [x, y, width, height].join()
      if (now !== last) {
        last = now
        desktop.show({run, url}, {x, y, width, height})
      }

      frame = requestAnimationFrame(follow)
    }

    follow()
    return () => {
      cancelAnimationFrame(frame)
      desktop.show(null)
    }
  }, [run, url])

  return (
    <div className="flex min-h-[420px] flex-1 flex-col gap-2">
      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" aria-label="Back" className="cursor-pointer" onClick={() => desktop.back()}><ArrowLeft /></Button>
        <Button variant="outline" size="icon" aria-label="Reload" className="cursor-pointer" onClick={() => desktop.reload()}><RotateCw /></Button>
        <p className="flex min-w-0 flex-1 items-center gap-2 text-muted-foreground">
          {state?.waiting && <><LoaderCircle className="size-4 animate-spin" /> Loading Machinery Pete… this can take 15 seconds</>}
          {state?.live && !state.waiting && 'Traktor is scraping in this page, so don\'t click in it.'}
        </p>
        {children}
      </div>
      <div ref={box} className="min-h-0 flex-1 rounded-lg border bg-muted" />
    </div>
  )
}

interface Props {
  /** another run is going, so none can be started */
  busy: boolean
  /** whether there are no runs yet */
  first: boolean
  onStart: (name: string) => void
  onClose: () => void
}

/** "New run": set up a search on the site itself, then scrape it */
export function NewSearch({busy, first, onStart, onClose}: Props) {
  // the filter form has been submitted and its results have loaded
  const [submitted, setSubmitted] = useState(false)
  const [url, setUrl] = useState('')
  // the search has no filters, so the user has to say they want everything
  const [unfiltered, setUnfiltered] = useState(false)
  const [wantsAll, setWantsAll] = useState(false)
  const everything = url.includes('category=tractors') ? 'all tractor auction data' : 'all auction data'
  const [waiting, setWaiting] = useState(false)
  const [refused, setRefused] = useState<string | null>(null)

  useEffect(() => desktop.onState(state => {
    // submitting the form is what puts "commit" in the address
    setSubmitted(state.canScrape && !state.waiting && new URL(state.url).searchParams.has('commit'))
    setUrl(state.url)
  }), [])

  // a different search needs asking about afresh
  useEffect(() => {
    setUnfiltered(false)
    setWantsAll(false)
  }, [url])

  async function scrape() {
    if (isUnfiltered(url) && !wantsAll) return setUnfiltered(true)
    setWaiting(true)
    setRefused(null)
    const {name, error} = await desktop.scrape()
    setWaiting(false)
    if (name) onStart(name)
    else setRefused(error ?? 'Could not start')
  }

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">New run</h2>
          <p className="text-muted-foreground">
            Set your filters, <b className="text-red-700 dark:text-red-400">submit the filter form</b>, then click "Scrape this search".
          </p>
        </div>
        {!first && <Button variant="ghost" className="cursor-pointer" onClick={onClose}>Back to runs</Button>}
      </div>
      {refused && <Alert variant="destructive"><AlertTitle className="line-clamp-none">{refused}</AlertTitle></Alert>}
      {unfiltered && (
        <Alert variant="destructive">
          <AlertTitle className="line-clamp-none text-base font-bold">You did not submit any filters</AlertTitle>
          <AlertDescription>
            <p>This will get <b>{everything}</b>, which takes a very long time. If you meant to filter, submit the filter form below and wait for the page to load.</p>
            <label className="mt-1 flex cursor-pointer items-center gap-2 font-semibold text-foreground">
              <input type="checkbox" className="size-4 accent-blue-600" checked={wantsAll} onChange={event => setWantsAll(event.target.checked)} />
              I understand this will get {everything}
            </label>
          </AlertDescription>
        </Alert>
      )}
      <SiteFrame target={{run: null, url: null}}>
        {busy && <span className="text-muted-foreground">A run is going. Wait for it, or stop it.</span>}
        {!busy && !submitted && <span className="text-muted-foreground">Submit the filter form to turn this on</span>}
        <Button className="cursor-pointer bg-blue-600 text-white hover:bg-blue-700" disabled={!submitted || busy || waiting || (unfiltered && !wantsAll)} onClick={scrape}>
          {waiting ? <LoaderCircle className="animate-spin" /> : <Play />} Scrape this search
        </Button>
      </SiteFrame>
    </>
  )
}
