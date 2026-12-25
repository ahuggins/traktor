/** What the app offers its own page, through preload.ts. Only types live here, as the page imports them too */

import type {Theme} from './config'

export type {Theme}

export interface Settings {
  directory: string
  /** also save a CSV file at the end of each run */
  csv: boolean
  theme: Theme
}

/** Which site page to show: a run's search, or (run null) the one for setting up a new run */
export interface Target {
  run: string | null
  url: string | null
}

export interface SiteState {
  /** the address the site view is on */
  url: string
  /** that address is a page of auction results */
  canScrape: boolean
  /** there is nothing to show yet */
  waiting: boolean
  /** this is the window a scrape is working in */
  live: boolean
}

export interface Rectangle {
  x: number
  y: number
  width: number
  height: number
}

export interface Desktop {
  /** puts the site over this rectangle of the page, or hides it */
  show: (target: Target | null, bounds?: Rectangle) => void
  /** starts loading a run's page before it is asked for, as the site is slow to arrive */
  preload: (run: string, url: string) => void
  back: () => void
  reload: () => void
  scrape: () => Promise<{name?: string; error?: string}>
  /** the right-click menu for a run. Says what was chosen, if anything */
  menu: (run: string) => Promise<'rename' | 'delete' | null>
  /** an empty name goes back to the one made from the search */
  rename: (run: string, label: string) => Promise<{error?: string}>
  /** asks first, then moves the run's folder to the Trash */
  remove: (run: string) => Promise<{error?: string}>
  /** shows the runs folder in Finder. Says why, if it couldn't */
  openFolder: () => Promise<{error?: string}>
  settings: () => Promise<Settings>
  /** asks where new runs should be saved */
  chooseFolder: () => Promise<Settings & {error?: string}>
  setCsv: (csv: boolean) => Promise<Settings>
  setTheme: (theme: Theme) => Promise<Settings>
  /** these two return a way to stop listening */
  onState: (callback: (state: SiteState) => void) => () => void
  onOpenSettings: (callback: () => void) => () => void
  /** a notification about a run was clicked */
  onOpenRun: (callback: (run: string) => void) => () => void
}
