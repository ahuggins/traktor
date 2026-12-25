import {ArrowRight} from 'lucide-react'
import {type ReactNode, useEffect, useState} from 'react'

import {Button} from '@/components/ui/button'
import {desktop} from '@/desktop'

import logo from '../../../build/icon.svg'

interface Props {
  directory: string
  /** the folder may have changed, so read the runs again */
  reload: () => void
  onStart: () => void
}

/** The first screen, while there are no runs */
export function Welcome({directory, reload, onStart}: Props) {
  const [csv, setCsv] = useState(false)
  useEffect(() => {
    desktop.settings().then(settings => setCsv(settings.csv))
  }, [])

  async function choose() {
    await desktop.chooseFolder()
    reload()
  }

  const steps: Array<[string, ReactNode]> = [
    ['Choose where to save your runs', (
      <span className="mt-1 flex items-center gap-3">
        <span className="min-w-0 flex-1 rounded-lg border bg-muted px-3 py-1.5 break-all">{directory}</span>
        <Button variant="outline" size="sm" className="cursor-pointer" onClick={choose}>Change…</Button>
      </span>
    )],
    ['Want CSV files too?', (
      <label className="mt-1 flex cursor-pointer items-start gap-2">
        <input type="checkbox" className="mt-0.5 size-4 accent-blue-600" checked={csv}
          onChange={async event => setCsv((await desktop.setCsv(event.target.checked)).csv)} />
        Save a CSV file when each run finishes, for Excel or Numbers
      </label>
    )],
    ['Submit the filter form (MOST IMPORTANT)', 'Traktor only sees your filters once the form is submitted.'],
    ['Click "Scrape this search"', 'Traktor saves every page of the results.'],
  ]

  return (
    <section className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center py-8 text-center">
      <img src={logo} alt="" className="size-20" />
      <h2 className="mt-4 text-xl font-semibold">No runs yet</h2>

      <ol className="my-6 w-full space-y-4 text-left">
        {steps.map(([name, text], index) => (
          <li key={name} className="flex gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">{index + 1}</span>
            <span className="min-w-0 flex-1">
              <b className={name.includes('MOST IMPORTANT') ? 'block text-red-700 dark:text-red-400' : 'block'}>{name}</b>
              <span className="block text-muted-foreground">{text}</span>
            </span>
          </li>
        ))}
      </ol>

      <Button size="lg" className="w-full cursor-pointer bg-blue-600 text-white hover:bg-blue-700" onClick={onStart}>
        Get started <ArrowRight />
      </Button>
    </section>
  )
}
