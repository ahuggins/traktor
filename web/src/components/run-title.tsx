import {type ReactNode, useCallback, useEffect, useState} from 'react'

import {Button} from '@/components/ui/button'
import {Input} from '@/components/ui/input'
import {desktop} from '@/desktop'
import {Run, title} from '@/runs'

/** A run's title, which turns into a box for renaming when the right-click menu asks */
interface Props {
  run: Run
  reload: () => void
  renaming: boolean
  onRenaming: () => void
  children: ReactNode
}

export function RunTitle({run, reload, renaming, onRenaming, children}: Props) {
  const [name, setName] = useState<string | null>(null)
  const [refused, setRefused] = useState<string | null>(null)
  // the old name starts out selected, so typing replaces it
  const select = useCallback((input: HTMLInputElement | null) => input?.select(), [])

  useEffect(() => {
    if (!renaming) return
    setName(title(run))
    onRenaming()
  }, [renaming])

  async function ask(action: Promise<{error?: string}>) {
    const {error} = await action
    setRefused(error ?? null)
    reload()
  }

  if (name !== null) {
    return (
      <form className="flex min-w-0 items-center gap-2" onSubmit={event => {
        event.preventDefault()
        setName(null)
        ask(desktop.rename(run.name, name))
      }}>
        <Input ref={select} autoFocus aria-label="Run name" placeholder="Leave empty for the usual name" className="w-72" maxLength={80}
          value={name} onChange={event => setName(event.target.value)}
          onKeyDown={event => event.key === 'Escape' && setName(null)} />
        <Button type="submit" className="cursor-pointer">Save</Button>
        <Button type="button" variant="ghost" className="cursor-pointer" onClick={() => setName(null)}>Cancel</Button>
      </form>
    )
  }

  return (
    <div className="flex min-w-0 items-center gap-1">
      {children}
      {refused && <span className="text-destructive">{refused}</span>}
    </div>
  )
}
