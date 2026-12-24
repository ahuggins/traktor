import {LoaderCircle, Play, Square} from 'lucide-react'
import {type ReactNode, useState} from 'react'

import {Button} from '@/components/ui/button'
import {Run} from '@/runs'

export function ResumeButton({run}: {run: Run}) {
  return (
    <ActionButton run={run} action="resume" label="Resume this job" busy="Starting…" icon={<Play />}
      className="bg-green-700 text-white hover:bg-green-800" />
  )
}

export function StopButton({run}: {run: Run}) {
  return (
    <ActionButton run={run} action="stop" label="Stop" busy="Stopping…" icon={<Square className="size-3 fill-current" />}
      className="bg-red-700 text-white hover:bg-red-800" />
  )
}

interface Props {
  run: Run
  action: 'resume' | 'stop'
  label: string
  busy: string
  icon: ReactNode
  className: string
}

/** Asks the view server to do something with a run */
function ActionButton({run, action, label, busy, icon, className}: Props) {
  const [waiting, setWaiting] = useState(false)
  const [refused, setRefused] = useState<string | null>(null)

  async function ask() {
    setWaiting(true)
    setRefused(null)
    try {
      const response = await fetch(`/api/runs/${encodeURIComponent(run.name)}/${action}`, {method: 'POST', headers: {'x-traktor': action}})
      if (!response.ok) setRefused(await response.text())
    } catch {
      setRefused('Cannot reach Traktor')
    }

    // the next refresh changes the run's status, which removes this button
    setTimeout(() => setWaiting(false), 4000)
  }

  return (
    <span className="flex shrink-0 items-center gap-2">
      {refused && <span className="text-destructive">{refused}</span>}
      <Button onClick={ask} disabled={waiting} className={`cursor-pointer ${className}`}>
        {waiting ? <LoaderCircle className="animate-spin" /> : icon}
        {waiting ? busy : label}
      </Button>
    </span>
  )
}
