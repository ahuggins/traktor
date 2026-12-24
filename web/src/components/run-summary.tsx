import {cn} from 'cn'
import {ArrowDownToLine, ArrowUpRight, Check, ChevronRight, Copy, FileBraces, FileSpreadsheet} from 'lucide-react'
import {type ReactNode, useState} from 'react'

import {ResumeButton, StopButton} from '@/components/run-actions'
import {RunProgress} from '@/components/run-progress'
import {SkippedTable} from '@/components/skipped-table'
import {StatusBadge} from '@/components/status-badge'
import {Alert, AlertTitle} from '@/components/ui/alert'
import {Collapsible, CollapsibleContent, CollapsibleTrigger} from '@/components/ui/collapsible'
import {Kbd} from '@/components/ui/kbd'
import {Skeleton} from '@/components/ui/skeleton'
import {Tabs, TabsContent, TabsList, TabsTrigger} from '@/components/ui/tabs'
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from '@/components/ui/table'
import {Tooltip, TooltipContent, TooltipTrigger} from '@/components/ui/tooltip'
import {Listing, pages, Run, shortWhen, status, title, webLink, when} from '@/runs'

export function RunSummary({run, listings}: {run: Run; listings: Listing[] | null}) {
  // null while the listings are still loading, so a zero is never shown before it is known
  const missing = (key: 'price' | 'hours' | 'serial_number') => listings?.filter(listing => listing[key] === null).length ?? null
  const quality: Array<[string, number | null]> = [
    ['Duplicates skipped', run.listings.found - run.listings.saved],
    ['Missing price', missing('price')],
    ['hours', missing('hours')],
    ['serial', missing('serial_number')],
  ]

  return (
    <section className="space-y-3">
      {/* one row: the files sit between the status and the command, which is shortened if space runs out */}
      <div className="flex items-center gap-3">
        <h2 className="flex shrink-0 items-center gap-3 text-xl font-semibold">
          <a href={webLink(run.search.url) ?? '#'} target="_blank" rel="noreferrer" title="Open this search" className="inline-flex items-center gap-1 underline decoration-border underline-offset-4 hover:decoration-current">
            {title(run)}<ArrowUpRight className="size-5" />
          </a>
          <StatusBadge run={run} />
        </h2>
        {/* a well: set into the page, so the files are easy to find */}
        <div className="mx-auto flex h-9 shrink-0 items-center gap-1 rounded-lg border bg-muted p-[3px] shadow-inner">
          <span className="flex items-center gap-1.5 pr-1.5 pl-2 text-muted-foreground">
            <ArrowDownToLine className="size-4" />{run.listings.saved > 0 ? 'Downloads:' : 'Download:'}
          </span>
          <Download run={run} file="listings.jsonl" />
          {/* without a CSV yet, the server makes one as it is downloaded */}
          {run.listings.saved > 0 && <Download run={run} file="listings.csv" />}
        </div>
        {status(run) === 'Running' && <StopButton key="stop" run={run} />}
        {(status(run) === 'Stopped' || status(run) === 'Interrupted') && (
          <p className="flex min-w-0 items-center justify-end gap-2">
            <ResumeButton run={run} />
            <Command text={`traktor resume ${run.name}`} />
          </p>
        )}
      </div>

      <RunDetails run={run} listings={listings}>
        {run.status !== 'finished' && <RunProgress run={run} className="h-1" />}
        {run.resumeError && !run.running && (
          <Alert variant="destructive"><AlertTitle className="line-clamp-none whitespace-pre-wrap">Could not resume: {run.resumeError}</AlertTitle></Alert>
        )}
        {/* stopping it was the user's own doing, so the Stopped badge says enough */}
        {run.lastError && run.lastError !== 'Stopped from the website' && <Alert variant="destructive"><AlertTitle className="line-clamp-none">{run.lastError}</AlertTitle></Alert>}
      </RunDetails>
    </section>
  )
}

/** The run's summary line, which opens the checks on its data and what each page gave. children sit between */
function RunDetails({run, listings, children}: {run: Run; listings: Listing[] | null; children: ReactNode}) {
  // null while the listings are still loading, so a zero is never shown before it is known
  const missing = (key: 'price' | 'hours' | 'serial_number') => listings?.filter(listing => listing[key] === null).length ?? null
  const quality: Array<[string, number | null]> = [
    ['Duplicates skipped', run.listings.found - run.listings.saved],
    ['Missing price', missing('price')],
    ['Missing hours', missing('hours')],
    ['Missing serial', missing('serial_number')],
  ]

  const latest = run.pageLog?.at(-1)

  return (
    <Collapsible className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <CollapsibleTrigger title="Run details" className="group flex cursor-pointer items-center gap-1.5 text-left text-muted-foreground hover:text-foreground">
          Started {shortWhen(run.startedAt)}{run.finishedAt && ` · finished ${shortWhen(run.finishedAt)}`} · {pages(run)} pages · {run.listings.saved.toLocaleString()} listings
          <ChevronRight className="size-4 shrink-0 transition-transform group-data-[state=open]:rotate-90" />
        </CollapsibleTrigger>
        {/* what the terminal is printing, so progress shows without opening the details */}
        {run.running && latest && (
          <p aria-live="polite" className="relative flex items-center gap-2.5 rounded-lg border bg-muted px-3 py-1.5 shadow-inner">
            {/* the pointer: a turned square showing two of its borders, aimed at the summary line */}
            <span aria-hidden className="absolute top-1/2 -left-[5px] size-2.5 -translate-y-1/2 rotate-45 border-b border-l bg-muted" />
            {/* a pulsing dot, to show this is what is happening now */}
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-green-500 opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-green-600" />
            </span>
            <span className="font-medium">Page {latest.page} of {run.pages.expected ?? '?'}</span>
            <span className="text-muted-foreground">|</span>
            <span className="text-muted-foreground">{latest.saved} of {latest.found} copied</span>
          </p>
        )}
      </div>
      {children}
      <CollapsibleContent className="space-y-3 rounded-lg border bg-muted p-4">
        {/* the exact times and where it is saved */}
        <p className="text-muted-foreground">Folder: {run.name} · started {when(run.startedAt)} · finished {when(run.finishedAt)}</p>
        <dl className="flex flex-wrap gap-x-8 gap-y-2">
          {quality.map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-lg font-semibold">{value === null ? <Skeleton className="my-1 h-5 w-10" /> : value.toLocaleString()}</dd>
            </div>
          ))}
        </dl>
        <Tabs defaultValue="pages" className="border-t pt-3">
          <TabsList className="bg-background">
            <TabsTrigger value="pages" className="px-4">Pages</TabsTrigger>
            <TabsTrigger value="skipped" className="px-4">Skipped ({run.listings.found - run.listings.saved})</TabsTrigger>
          </TabsList>
          <TabsContent value="pages">
            {run.pageLog?.length ? <PageTable entries={run.pageLog} /> : <p className="text-muted-foreground">No pages recorded yet.</p>}
          </TabsContent>
          <TabsContent value="skipped"><SkippedTable run={run} /></TabsContent>
        </Tabs>
      </CollapsibleContent>
    </Collapsible>
  )
}

function Download({run, file}: {run: Run; file: string}) {
  const csv = file.endsWith('.csv')
  // each type has its own icon and colour, so they can be told apart at a glance
  const Icon = csv ? FileSpreadsheet : FileBraces

  return (
    <a href={`/files/${encodeURIComponent(run.name)}/${file}`}
      title={csv && !run.hasCsv ? 'Make a CSV from this run and download it' : `Download ${file}`}
      className="flex h-full items-center gap-1.5 rounded-md border bg-background px-2.5 text-[13px] font-semibold shadow-xs outline-none transition hover:-translate-y-px hover:border-foreground/30 hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring/50 active:translate-y-0 active:shadow-xs dark:bg-zinc-900">
      <Icon className={cn('size-4', csv ? 'text-green-600 dark:text-green-400' : 'text-amber-600 dark:text-amber-400')} />
      {file.split('.')[1].toUpperCase()}
    </a>
  )
}

/** A terminal command that copies itself when clicked */
function Command({text}: {text: string}) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" onClick={copy}
          className="group inline-flex min-w-0 cursor-pointer items-stretch overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950 text-left text-zinc-100 shadow-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:border-zinc-700">
          <Kbd className="h-auto min-w-0 justify-start gap-2.5 rounded-none bg-transparent px-3.5 py-2 font-mono text-[13px] font-normal text-zinc-100">
            <span className="text-green-400">$</span>
            <span className="truncate">{text}</span>
          </Kbd>
          <span className={cn('flex w-24 shrink-0 items-center justify-center gap-1.5 border-l border-zinc-800 text-xs font-medium group-hover:bg-zinc-800 dark:border-zinc-700', copied ? 'text-green-400' : 'text-zinc-400 group-hover:text-zinc-100')}>
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </span>
        </button>
      </TooltipTrigger>
      {/* styled as a card rather than the default solid block */}
      <TooltipContent side="bottom" align="end" sideOffset={6} arrow={false}
        className="rounded-lg border bg-popover px-3 py-2 text-popover-foreground shadow-lg">
        Copy this command to run in the terminal
      </TooltipContent>
    </Tooltip>
  )
}

function PageTable({entries}: {entries: NonNullable<Run['pageLog']>}) {
  return (
    <div className="max-h-72 overflow-auto">
      <Table>
        <TableHeader>
          <TableRow>{['Page', 'On the page', 'Saved', 'Skipped', 'At'].map(name => <TableHead key={name}>{name}</TableHead>)}</TableRow>
        </TableHeader>
        <TableBody>
          {/* newest first, so a running scrape shows its latest page at the top */}
          {entries.toReversed().map((entry, index) => (
            <TableRow key={index}>
              {[entry.page, entry.found, entry.saved, entry.found - entry.saved, new Date(entry.at).toLocaleTimeString()].map((value, cell) => <TableCell key={cell}>{value}</TableCell>)}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
