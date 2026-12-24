import {Plus, Tractor} from 'lucide-react'
import {useState} from 'react'
import {cn} from 'cn'

import {AttentionBanner} from '@/components/attention-banner'
import {Listings} from '@/components/listings'
import {NewRunPanel} from '@/components/new-run'
import {RunProgress} from '@/components/run-progress'
import {RunSummary} from '@/components/run-summary'
import {StatusBadge} from '@/components/status-badge'
import {Button} from '@/components/ui/button'
import {Alert, AlertTitle} from '@/components/ui/alert'
import {pages, Run, shortWhen, title, useListings, useRuns} from '@/runs'

export function App() {
  const {data, failed, reload} = useRuns()
  const [chosen, setChosen] = useState(() => sessionStorage.getItem('run'))
  const [adding, setAdding] = useState(false)
  const runs = data?.runs ?? []
  const run = runs.find(run => run.name === chosen) ?? runs[0]

  const starting = data?.starting ?? false
  const busy = starting || runs.some(run => run.running)

  const panel = adding || starting || !run

  function choose(name: string) {
    setAdding(false)
    sessionStorage.setItem('run', name)
    setChosen(name)
  }

  /** so the new run, being the latest, is the one shown when it appears */
  function follow() {
    setAdding(false)
    sessionStorage.removeItem('run')
    setChosen(null)
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden">
    <AttentionBanner run={runs.find(item => item.running && item.attention)} onShow={choose} />
    <div className="grid min-h-0 flex-1 grid-cols-[300px_1fr] grid-rows-[minmax(0,1fr)] overflow-hidden">
      <nav className="relative flex min-h-0 flex-col border-r bg-muted/40">
        <header className="space-y-3 border-b px-3 py-3.5">
          <h1 className="flex items-center gap-2 px-1 text-base font-semibold">
            <Tractor className="size-5 text-green-700 dark:text-green-500" /> Traktor
          </h1>
          <Button className="w-full cursor-pointer bg-green-700 text-white hover:bg-green-800" disabled={!data} onClick={() => setAdding(true)}>
            <Plus /> New run
          </Button>
        </header>
        <div className="relative space-y-1.5 overflow-auto overscroll-contain p-2">
          {runs.map(item => (
            <button
              key={item.name}
              aria-current={item === run && !panel}
              onClick={() => choose(item.name)}
              className={cn('block w-full cursor-pointer rounded-lg border border-transparent px-3 py-2.5 text-left transition-colors hover:bg-background/70',
                item === run && !panel && 'border-border bg-background shadow-sm hover:bg-background')}
            >
              <span className="flex items-center justify-between gap-2"><b className="truncate">{title(item)}</b><StatusBadge run={item} /></span>
              <span className="block text-xs text-muted-foreground">{shortWhen(item.startedAt)}</span>
              <RunProgress run={item} className="my-2" />
              <span className="block text-xs text-muted-foreground">Pages {pages(item)}, {item.listings.saved} listings</span>
            </button>
          ))}
        </div>
      </nav>
      <main className="relative space-y-4 overflow-auto overscroll-contain px-6 py-5 [scrollbar-gutter:stable]">
        {failed && <Alert variant="destructive"><AlertTitle>Cannot reach Traktor. Is "traktor view" still running?</AlertTitle></Alert>}
        {data && panel && (
          <NewRunPanel starting={starting} error={data.startError} directory={data.directory} first={!run} busy={busy && !starting}
            reload={reload} onStart={follow} onClose={() => setAdding(false)} />
        )}
        {data?.startError && !panel && <Alert variant="destructive"><AlertTitle className="line-clamp-none">{data.startError}</AlertTitle></Alert>}
        {!panel && run && <RunView key={run.name} run={run} />}
      </main>
    </div>
    </div>
  )
}

/** Keyed by run name, so choosing another run starts afresh */
function RunView({run}: {run: Run}) {
  const listings = useListings(run)

  return (
    <>
      <RunSummary run={run} listings={listings} />
      <Listings listings={listings} />
    </>
  )
}
