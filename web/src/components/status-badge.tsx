import {cn} from 'cn'

import {Badge} from '@/components/ui/badge'
import {Run, Status, status} from '@/runs'

const colours: Record<Status, string> = {
  Finished: 'border-green-600 text-green-700 dark:text-green-400',
  Running: 'border-blue-600 text-blue-700 dark:text-blue-400',
  Stopped: 'border-red-600 text-red-700 dark:text-red-400',
  Interrupted: 'border-amber-600 text-amber-700 dark:text-amber-400',
}

export function StatusBadge({run}: {run: Run}) {
  if (run.running && run.attention) return <Badge className="animate-pulse bg-red-600 text-white">Needs you</Badge>
  const value = status(run)
  return <Badge variant="outline" className={cn(colours[value])}>{value}</Badge>
}
