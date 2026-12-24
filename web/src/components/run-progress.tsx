import {cn} from 'cn'

import {Progress} from '@/components/ui/progress'
import {pages, Run} from '@/runs'

export function RunProgress({run, className}: {run: Run; className?: string}) {
  const {completed, expected} = run.pages
  const percent = expected ? Math.min(100, (completed / expected) * 100) : 0

  return (
    <Progress
      value={percent}
      aria-label={`Pages done: ${pages(run)}`}
      className={cn('h-1.5 bg-foreground/10 *:bg-green-600', className)}
    />
  )
}
