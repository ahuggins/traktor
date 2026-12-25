import {useEffect, useState} from 'react'

import {Alert, AlertTitle} from '@/components/ui/alert'
import {Button} from '@/components/ui/button'
import {desktop, type Settings, type Theme} from '@/desktop'

const THEMES: Array<[Theme, string]> = [['system', 'Match my Mac'], ['light', 'Light'], ['dark', 'Dark']]

/** Where runs are saved, whether a CSV file is saved with them, and how the app looks */
export function SettingsPanel({onClose}: {onClose: () => void}) {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [refused, setRefused] = useState<string | null>(null)

  useEffect(() => {
    desktop.settings().then(setSettings)
  }, [])

  async function choose() {
    const {error, ...next} = await desktop.chooseFolder()
    setRefused(error ?? null)
    setSettings(next)
  }

  if (!settings) return null

  return (
    <section className="max-w-2xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-semibold">Settings</h2>
        <Button variant="ghost" className="cursor-pointer" onClick={onClose}>Done</Button>
      </div>
      {refused && <Alert variant="destructive"><AlertTitle className="line-clamp-none">{refused}</AlertTitle></Alert>}

      <div className="space-y-2">
        <h3 className="font-semibold">Where runs are saved</h3>
        <div className="flex items-center gap-3">
          <p className="min-w-0 flex-1 rounded-lg border bg-muted px-3 py-2 break-all">{settings.directory}</p>
          <Button variant="outline" className="cursor-pointer" onClick={choose}>Change…</Button>
        </div>
        <p className="text-muted-foreground">Runs already saved stay where they are, and only the runs in this folder are listed.</p>
      </div>

      <fieldset className="space-y-2">
        <legend className="mb-2 font-semibold">Appearance</legend>
        <div className="flex gap-6">
          {THEMES.map(([theme, label]) => (
            <label key={theme} className="flex cursor-pointer items-center gap-2">
              <input type="radio" name="theme" className="size-4 accent-blue-600" checked={settings.theme === theme}
                onChange={async () => setSettings(await desktop.setTheme(theme))} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" className="mt-1 size-4 accent-blue-600" checked={settings.csv}
          onChange={async event => setSettings(await desktop.setCsv(event.target.checked))} />
        <span>
          <b className="block">Also save a CSV file when a run finishes</b>
          <span className="text-muted-foreground">For Excel or Numbers. You can always download a CSV from a run, whether this is on or not.</span>
        </span>
      </label>
    </section>
  )
}
