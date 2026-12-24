import {TriangleAlert} from 'lucide-react'
import {useEffect} from 'react'

import {Button} from '@/components/ui/button'
import {Run, title} from '@/runs'

/** A loud bar across the top while a scrape waits on the user. The tab's title flashes too, for when it is hidden */
export function AttentionBanner({run, onShow}: {run: Run | undefined; onShow: (name: string) => void}) {
  const waiting = Boolean(run)

  useEffect(() => {
    if (!waiting) return
    const usual = document.title
    let flash = false
    const timer = window.setInterval(() => {
      flash = !flash
      document.title = flash ? '⚠️ ACTION NEEDED' : usual
    }, 1000)
    return () => {
      window.clearInterval(timer)
      document.title = usual
    }
  }, [waiting])

  if (!run) return null

  return (
    <div role="alert" className="flex items-center gap-4 bg-red-600 px-6 py-4 text-white">
      <TriangleAlert className="size-10 shrink-0 animate-pulse" />
      <div className="min-w-0 flex-1">
        <p className="text-xl font-bold">{run.attention}</p>
        <p>The {title(run)} run is paused on page {run.pages.next} and carries on by itself once the listings are back. Press ⌘R in that window.</p>
      </div>
      <Button variant="secondary" className="cursor-pointer bg-white text-red-700 hover:bg-white/90" onClick={() => onShow(run.name)}>Show run</Button>
    </div>
  )
}
