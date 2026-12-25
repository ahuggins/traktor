import {Check, FolderOpen, Plus, Settings as Cog} from 'lucide-react'
import {useEffect, useState} from 'react'
import {cn} from 'cn'

import logo from '../../build/icon.svg'

import {AttentionBanner} from '@/components/attention-banner'
import {Listings} from '@/components/listings'
import {RunProgress} from '@/components/run-progress'
import {RunSummary} from '@/components/run-summary'
import {SettingsPanel} from '@/components/settings'
import {NewSearch, SiteFrame} from '@/components/site-frame'
import {StatusBadge} from '@/components/status-badge'
import {Welcome} from '@/components/welcome'
import {Button} from '@/components/ui/button'
import {Alert, AlertTitle} from '@/components/ui/alert'
import {Tabs, TabsList, TabsTrigger} from '@/components/ui/tabs'
import {desktop} from '@/desktop'
import {day, filterSummary, pages, Run, status, title, useListings, useRuns} from '@/runs'

export function App() {
  const {data, failed, reload} = useRuns()
  const [chosen, setChosen] = useState(() => sessionStorage.getItem('run'))
  const [adding, setAdding] = useState(false)
  /** what a run is showing: its details or its page on the site */
  const [tab, setTab] = useState('details')
  const [settings, setSettings] = useState(false)
  /** the run the right-click menu asked to rename */
  const [renaming, setRenaming] = useState<string | null>(null)
  useEffect(() => desktop.onOpenSettings(() => setSettings(true)), [])
  // from clicking a notification
  useEffect(() => desktop.onOpenRun(name => {
    choose(name)
    setTab('details')
  }), [])
  const runs = data?.runs ?? []
  const run = runs.find(run => run.name === chosen) ?? runs[0]

  const busy = runs.some(run => run.running)
  /** the main area is for starting a run, not for looking at one */
  const panel = adding || !run

  async function menu(name: string) {
    const chosen = await desktop.menu(name)
    if (chosen === 'rename') {
      choose(name)
      setTab('details')
      setRenaming(name)
    } else if (chosen === 'delete') {
      const {error} = await desktop.remove(name)
      if (error) window.alert(error)
      reload()
    }
  }

  function choose(name: string) {
    setSettings(false)
    setAdding(false)
    sessionStorage.setItem('run', name)
    setChosen(name)
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden">
    <AttentionBanner run={runs.find(item => item.running && item.attention)} onShow={name => {
      choose(name)
      setTab('site')
    }} />
    <div className="grid min-h-0 flex-1 grid-cols-[300px_1fr] grid-rows-[minmax(0,1fr)] overflow-hidden">
      <nav className="relative flex min-h-0 flex-col border-r bg-muted/40">
        <header className="space-y-3 border-b px-3 py-3.5">
          <h1 className="flex items-center gap-2 px-1 text-base font-semibold">
            <img src={logo} alt="" className="size-6" /> Traktor
          </h1>
          <Button className="w-full cursor-pointer bg-blue-600 text-white hover:bg-blue-700" disabled={!data} onClick={() => {
            setSettings(false)
            setAdding(true)
          }}>
            <Plus /> New run
          </Button>
        </header>
        <div className="relative space-y-1.5 overflow-auto overscroll-contain p-2">
          <button type="button" className="flex cursor-pointer items-center gap-1.5 px-3 pt-1 text-xs text-muted-foreground hover:text-foreground hover:underline"
            onClick={async () => {
              const {error} = await desktop.openFolder()
              if (error) window.alert(error)
            }}>
            <FolderOpen className="size-3.5" /> View runs data
          </button>
          {runs.map(item => (
            <button
              key={item.name}
              aria-current={item === run && !panel && !settings}
              onClick={() => choose(item.name)}
              onContextMenu={event => {
                event.preventDefault()
                menu(item.name)
              }}
              className={cn('block w-full cursor-pointer rounded-lg border border-transparent px-3 py-2.5 text-left transition-colors hover:bg-background/70',
                item === run && !panel && !settings && 'border-blue-600/50 bg-blue-600/15 shadow-sm hover:bg-blue-600/15')}
            >
              <span className="flex items-center justify-between gap-2">
                <b className="truncate">{title(item)}</b>
                {/* a badge only for the one that's going. One that stopped short shows that with its progress bar */}
                {status(item) === 'Finished' && <Check aria-label="Finished" className="size-4 shrink-0 text-green-600 dark:text-green-400" />}
                {status(item) === 'Running' && <StatusBadge run={item} />}
              </span>
              <span className="block truncate text-xs" title={filterSummary(item) || undefined}>{filterSummary(item) || 'No other filters'}</span>
              {status(item) !== 'Finished' && <RunProgress run={item} className="my-2" />}
              <span className="block text-xs text-muted-foreground">
                {status(item) !== 'Finished' && `Page ${pages(item)} · `}{item.listings.saved.toLocaleString()} listings · {day(item.startedAt)}
              </span>
            </button>
          ))}
        </div>
        <footer className="mt-auto border-t p-2">
          <Button variant="ghost" className={cn('w-full cursor-pointer justify-start', settings && 'bg-background shadow-sm')} onClick={() => setSettings(true)}>
            <Cog /> Settings
          </Button>
        </footer>
      </nav>
      <main className="relative flex flex-col gap-4 overflow-auto overscroll-contain px-6 py-5 [scrollbar-gutter:stable]">
        {failed && <Alert variant="destructive"><AlertTitle>Traktor isn't responding. Quit it and open it again.</AlertTitle></Alert>}
        {settings && <SettingsPanel onClose={() => setSettings(false)} />}
        {!settings && data && !run && !adding && <Welcome directory={data.directory} reload={reload} onStart={() => setAdding(true)} />}
        {!settings && data && adding && (
          <NewSearch first={!run} busy={busy} onClose={() => setAdding(false)} onStart={name => {
            reload()
            setTab('details')
            choose(name)
          }} />
        )}
        {!settings && !panel && run && <RunView key={run.name} run={run} tab={tab} onTab={setTab} reload={reload}
          renaming={renaming === run.name} onRenaming={() => setRenaming(null)} />}
      </main>
    </div>
    </div>
  )
}

/** Keyed by run name, so choosing another run starts afresh */
interface ViewProps {
  run: Run
  tab: string
  onTab: (tab: string) => void
  reload: () => void
  /** the name should open for editing, which onRenaming says has been done */
  renaming: boolean
  onRenaming: () => void
}

function RunView({run, tab, onTab, reload, renaming, onRenaming}: ViewProps) {
  const listings = useListings(run)
  const onSite = tab === 'site'

  // the run being scraped already has its page open
  useEffect(() => {
    if (!run.running) desktop.preload(run.name, run.search.url)
  }, [run.name, run.search.url, run.running])

  return (
    <>
      <Tabs value={tab} onValueChange={onTab} className="shrink-0 border-b pb-[5px]">
        <TabsList variant="line">
          <TabsTrigger value="details" className="cursor-pointer px-4">Run Details</TabsTrigger>
          <TabsTrigger value="site" className="cursor-pointer px-4">View Machinery Pete</TabsTrigger>
        </TabsList>
      </Tabs>
      {onSite ? (
        <SiteFrame target={{run: run.name, url: run.search.url}} />
      ) : (
        <>
          <RunSummary run={run} listings={listings} reload={reload} renaming={renaming} onRenaming={onRenaming} />
          <Listings listings={listings} />
        </>
      )}
    </>
  )
}
