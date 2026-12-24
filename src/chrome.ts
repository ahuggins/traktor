import {execFile} from 'node:child_process'
import {promisify} from 'node:util'

import {sleep} from './scrape'

const run = promisify(execFile)

async function chrome(...args: string[]): Promise<string> {
  // results pages are several MB, well over the 1 MB default
  const {stdout} = await run('chrome-cli', args, {maxBuffer: 50 * 1024 * 1024, timeout: 30_000})
  return stdout
}

const field = (info: string, name: string) =>
  info.split('\n').find(line => line.startsWith(`${name}: `))?.slice(name.length + 2) ?? ''

export async function findTab(): Promise<string> {
  const line = (await chrome('list', 'tabs')).split('\n').find(line => line.includes('Machinery Pete'))
  const tab = line?.match(/\d+/)?.[0]
  if (!tab) throw new Error('No Machinery Pete tab found. Open your search in Chrome, or pass --tab')
  return tab
}

/** Opens a blank tab for Traktor to work in and returns its id */
export async function openTab(): Promise<string> {
  const id = field(await chrome('open', 'about:blank'), 'Id')
  if (!id) throw new Error('Could not open a new Chrome tab')
  return id
}

export async function closeTab(tab: string): Promise<void> {
  await chrome('close', '-t', tab)
}

export async function tabUrl(tab: string): Promise<string> {
  return field(await chrome('info', '-t', tab), 'Url')
}

/** Opens a results page in the tab and returns its HTML once it has finished loading */
export async function loadPage(url: string, tab: string): Promise<string> {
  const wanted = new URL(url).searchParams.get('page')
  // the page navigates itself, because setting a tab's address from outside can bring Chrome to the front
  await chrome('execute', `window.location.href = ${JSON.stringify(url)}`, '-t', tab)

  for (let waited = 0; waited < 30; waited++) {
    await sleep(1000)
    const info = await chrome('info', '-t', tab)
    // check the page number, so the previous page is never mistaken for this one
    const address = field(info, 'Url')
    const current = URL.canParse(address) ? new URL(address).searchParams.get('page') : null
    if (current === wanted && field(info, 'Loading') === 'No') return chrome('source', '-t', tab)
  }

  throw new Error('the page did not finish loading within 30 seconds')
}
