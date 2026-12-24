import {execFile} from 'node:child_process'

/** Opens a Finder window with the file selected */
export function showInFinder(filepath: string): void {
  // only a convenience, so a failure is ignored
  execFile('open', ['-R', filepath], () => {})
}
