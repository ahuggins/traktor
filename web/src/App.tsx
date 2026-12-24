import {useState} from 'react'
import {cn} from 'cn'

import {Listings} from '@/components/listings'
import {RunProgress} from '@/components/run-progress'
import {RunSummary} from '@/components/run-summary'
import {StatusBadge} from '@/components/status-badge'
import {Alert, AlertTitle} from '@/components/ui/alert'
import {pages, Run, shortWhen, title, useListings, useRuns} from '@/runs'

export function App() {
  const {data, failed} = useRuns()
  const [chosen, setChosen] = useState(() => sessionStorage.getItem('run'))
  const runs = data?.runs ?? []
  const run = runs.find(run => run.name === chosen) ?? runs[0]

  function choose(name: string) {
    sessionStorage.setItem('run', name)
    setChosen(name)
  }

  return (
    <div className="grid h-screen grid-cols-[300px_1fr] overflow-hidden">
      <nav className="relative overflow-auto overscroll-contain border-r">
        <h1 className="px-4 py-3.5 text-[15px] font-semibold">Traktor runs</h1>
        {runs.map(item => (
          <button
            key={item.name}
            aria-current={item === run}
            onClick={() => choose(item.name)}
            className={cn('block w-full cursor-pointer border-t px-4 py-2.5 text-left hover:bg-muted/60', item === run && 'bg-muted shadow-[inset_3px_0] shadow-green-700')}
          >
            <span className="flex items-center gap-2"><b>{title(item)}</b><StatusBadge run={item} /></span>
            <span className="block text-muted-foreground">{shortWhen(item.startedAt)}</span>
            <RunProgress run={item} className="my-1.5" />
            <span className="block text-muted-foreground">Pages {pages(item)}, {item.listings.saved} listings</span>
          </button>
        ))}
      </nav>
      <main className="relative space-y-4 overflow-auto overscroll-contain px-6 py-5 [scrollbar-gutter:stable]">
        {failed && <Alert variant="destructive"><AlertTitle>Cannot reach Traktor. Is "traktor view" still running?</AlertTitle></Alert>}
        {data && !run && <p>No runs yet in {data.directory}. Run "traktor scrape" to make one.</p>}
        {run && <RunView key={run.name} run={run} />}
      </main>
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
