import {execFileSync, spawn} from 'node:child_process'
import path from 'node:path'

/** Starts "traktor resume <name>" and calls done when it ends, with its error output if it failed. Returns a way to stop it */
export type Launch = (name: string, done: (error: string | null) => void) => () => void

export const launchResume: Launch = (name, done) => {
  // not detached, so Ctrl+C on the view command stops the scrape too
  const child = spawn(process.execPath, [path.resolve(__dirname, '../bin/run'), 'resume', name], {
    stdio: ['ignore', 'ignore', 'pipe'],
  })

  let output = ''
  child.stderr!.on('data', chunk => (output = (output + chunk).slice(-600)))
  child.on('error', error => done(error.message))
  // a signal means someone stopped it, which isn't a failure to report
  child.on('close', (code, signal) => done(code === 0 || signal ? null : output.trim() || 'The resume command failed'))
  return () => child.kill()
}

export interface NewScrape {
  /** undefined if the process couldn't start */
  pid: number | undefined
  cancel: () => void
}

/** Starts "traktor scrape <url>" and calls done when it ends, with its error output if it failed */
export type Start = (url: string, done: (error: string | null) => void) => NewScrape

export const startScrape: Start = (url, done) => {
  const child = spawn(process.execPath, [path.resolve(__dirname, '../bin/run'), 'scrape', url], {
    stdio: ['ignore', 'ignore', 'pipe'],
  })

  let output = ''
  child.stderr!.on('data', chunk => (output = (output + chunk).slice(-600)))
  child.on('error', error => done(error.message))
  child.on('close', (code, signal) => done(code === 0 || signal ? null : output.trim() || 'The scrape command failed'))

  return {pid: child.pid, cancel: () => child.kill()}
}

/** Stops a scrape that was started in a terminal. False if that process isn't one */
export function stopScrape(pid: number): boolean {
  try {
    // the system reuses process ids, so make sure this one is still Traktor before stopping it
    const command = execFileSync('ps', ['-p', String(pid), '-o', 'command='], {encoding: 'utf8'})
    if (!/(traktor|bin\/(run|dev))\s+(scrape|resume)/.test(command)) return false
    process.kill(pid)
    return true
  } catch {
    return false
  }
}
