import {ArrowUpRight, LoaderCircle, Play, Tractor} from 'lucide-react'
import {type ReactNode, useState} from 'react'

import {Alert, AlertDescription, AlertTitle} from '@/components/ui/alert'
import {Button} from '@/components/ui/button'
import {Input} from '@/components/ui/input'

import {isUnfiltered} from '../../../src/search'

/** Already set to tractors, newest sale first and 72 to a page, which saves a few clicks */
const RESULTS_PAGE = 'https://www.machinerypete.com/auction_results?manual_sort=&old_location_str=&category=tractors&make_name=&model_name=&year%5Bmin%5D=&year%5Bmax%5D=&price%5Bmin%5D=&price%5Bmax%5D=&hours%5Bmin%5D=&hours%5Bmax%5D=&sale_date%5Bmin%5D=&sale_date%5Bmax%5D=&sale_type=&country=&commit=Submit+Filters&sort_term=auction_listing_sold_date_recent_first&limit=72'

const STEPS: Array<[string, ReactNode]> = [
  ['Search on Machinery Pete', (
    <>Add any filters on the{' '}
      <a href={RESULTS_PAGE} target="_blank" rel="noreferrer" className="inline-flex items-center text-foreground underline underline-offset-2">
        auction results page<ArrowUpRight className="size-3.5" />
      </a>
    </>
  )],
  ['Submit the filter form (MOST IMPORTANT)', 'This makes Machinery Pete put your filters into the address.'],
  ['Copy the address', 'After the page reloads, copy the whole address from the top of your browser.'],
  ['Paste it here', 'Traktor saves every page of the results.'],
]

interface Props {
  /** a run has been asked for and hasn't appeared yet */
  starting: boolean
  error: string | null
  directory: string
  /** whether there are no runs yet */
  first: boolean
  /** another run is going, so none can be started */
  busy: boolean
  reload: () => void
  /** a run was asked for */
  onStart: () => void
  /** leaves the panel, when there are runs to go back to */
  onClose: () => void
}

/** How to start a run: shown when there are none, and behind the "New run" button */
export function NewRunPanel({starting, error, directory, first, busy, reload, onStart, onClose}: Props) {
  const [address, setAddress] = useState('')
  const [waiting, setWaiting] = useState(false)
  const [refused, setRefused] = useState<string | null>(null)
  // the address has no filters, so the user has to say they want everything
  const [unfiltered, setUnfiltered] = useState(false)
  const [wantsAll, setWantsAll] = useState(false)
  const everything = address.includes('category=tractors') ? 'all tractor auction data' : 'all auction data'

  async function start() {
    if (await ask('start', `?url=${encodeURIComponent(address.trim())}`)) onStart()
  }

  /** Asks the view server to start or cancel a run. False if it was refused */
  async function ask(action: 'start' | 'cancel', query = '') {
    setWaiting(true)
    setRefused(null)
    let done = false
    try {
      const response = await fetch(`/api/new-run/${action}${query}`, {method: 'POST', headers: {'x-traktor': action}})
      done = response.ok
      if (!done) setRefused(await response.text())
    } catch {
      setRefused('Cannot reach Traktor')
    }
    reload()
    setWaiting(false)
    return done
  }

  const problem = refused ?? error

  return (
    <section className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center py-8 text-center">
      <span className="rounded-full bg-green-700/10 p-4 text-green-700 dark:text-green-500"><Tractor className="size-9" /></span>
      <h2 className="mt-4 text-xl font-semibold">{first && !starting ? 'No runs yet' : 'New run'}</h2>

      <ol className="my-6 w-full space-y-4 text-left">
        {STEPS.map(([name, text], index) => (
          <li key={name} className="flex gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-green-700 text-xs font-semibold text-white">{index + 1}</span>
            {/* skipping the filter form is the easy mistake, so that step stands out */}
            <span><b className={name.includes('MOST IMPORTANT') ? 'block text-red-700 dark:text-red-400' : 'block'}>{name}</b><span className="text-muted-foreground">{text}</span></span>
          </li>
        ))}
      </ol>

      {problem && <Alert variant="destructive" className="mb-4 text-left"><AlertTitle className="line-clamp-none">{problem}</AlertTitle></Alert>}

      {starting ? (
        <div className="flex items-center gap-3">
          <p className="flex items-center gap-2 text-muted-foreground"><LoaderCircle className="size-4 animate-spin" /> Starting… a Chrome window will open. Leave it open.</p>
          <Button variant="outline" className="cursor-pointer" disabled={waiting} onClick={() => ask('cancel')}>Cancel</Button>
        </div>
      ) : (
        <form className="w-full space-y-2" onSubmit={event => {
          event.preventDefault()
          if (isUnfiltered(address.trim()) && !wantsAll) setUnfiltered(true)
          else start()
        }}>
          <Input type="url" required autoFocus aria-label="Search address" className="h-11" placeholder="https://www.machinerypete.com/auction_results?…"
            value={address} onChange={event => {
              setAddress(event.target.value)
              setUnfiltered(false)
              setWantsAll(false)
            }} />
          {unfiltered && (
            <Alert variant="destructive" className="text-left">
              <AlertTitle className="line-clamp-none text-base font-bold">You did not submit any filters</AlertTitle>
              <AlertDescription>
                <p>This will get <b>{everything}</b>, which takes a very long time. If you meant to filter, submit the filter form on Machinery Pete, wait for the page to load, then copy the URL.</p>
                <label className="mt-1 flex cursor-pointer items-center gap-2 font-semibold text-foreground">
                  <input type="checkbox" className="size-4 accent-green-700" checked={wantsAll} onChange={event => setWantsAll(event.target.checked)} />
                  I understand this will get {everything}
                </label>
              </AlertDescription>
            </Alert>
          )}
          <Button type="submit" size="lg" className="w-full cursor-pointer bg-green-700 text-white hover:bg-green-800" disabled={waiting || busy || (unfiltered && !wantsAll)}>
            {waiting ? <LoaderCircle className="animate-spin" /> : <Play />} Start scraping
          </Button>
          {busy && <p className="pt-1 text-muted-foreground">A run is going. Wait for it to finish, or stop it.</p>}
          {!first && <Button type="button" variant="ghost" className="cursor-pointer" onClick={onClose}>Back to runs</Button>}
        </form>
      )}

      <p className="mt-6 text-xs break-all text-muted-foreground">Results are saved in {directory}</p>
    </section>
  )
}
