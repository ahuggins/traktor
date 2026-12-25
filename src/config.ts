import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const FILETYPES = ['jsonl', 'csv'] as const
export type Filetype = (typeof FILETYPES)[number]

export const DEFAULT_RUNS_DIRECTORY = path.join(os.homedir(), 'Desktop', 'traktor_runs')

/** "system" follows the Mac's own setting */
export const THEMES = ['system', 'light', 'dark'] as const
export type Theme = (typeof THEMES)[number]

interface Config {
  filetype?: Filetype
  theme?: Theme
  runsDirectory?: string
}

// outside the project, so the settings survive a git pull or a fresh clone
const DIRECTORY = path.join(os.homedir(), '.traktor')

function read(directory: string): Config {
  const file = path.join(directory, 'config.json')
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
}

function save(changes: Config, directory: string): void {
  mkdirSync(directory, {recursive: true})
  writeFileSync(path.join(directory, 'config.json'), JSON.stringify({...read(directory), ...changes}))
}

export const getFiletype = (directory = DIRECTORY): Filetype => read(directory).filetype ?? 'jsonl'

export const setFiletype = (filetype: Filetype, directory = DIRECTORY) => save({filetype}, directory)

export const getTheme = (directory = DIRECTORY): Theme => read(directory).theme ?? 'system'

export const setTheme = (theme: Theme, directory = DIRECTORY) => save({theme}, directory)

export const getRunsDirectory = (directory = DIRECTORY): string => read(directory).runsDirectory ?? DEFAULT_RUNS_DIRECTORY

export const setRunsDirectory = (runsDirectory: string, directory = DIRECTORY) => save({runsDirectory}, directory)

/** A typed-in folder as a full path; "~" means the home folder */
export function toFullPath(input: string): string {
  return path.resolve(input.replace(/^~(?=$|\/)/, os.homedir()))
}
