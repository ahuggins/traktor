import os from 'node:os'
import path from 'node:path'
import {chromium} from 'playwright-core'

/** Traktor's own Chrome profile, so your everyday browser is never touched */
const PROFILE = path.join(os.homedir(), '.traktor', 'chrome-profile')

export interface Browser {
  /** Opens a results page and returns its HTML once the listings are there */
  load: (url: string) => Promise<string>
  /** Shows a page for the user to work with */
  show: (url: string) => Promise<void>
  /** The address the window is on now */
  address: () => string
  close: () => Promise<void>
}

export async function openBrowser(): Promise<Browser> {
  const context = await chromium
    .launchPersistentContext(PROFILE, {
      channel: 'chrome',
      headless: false,
      viewport: null,
      // used with MachineryPete's permission: without it the site serves an empty page
      args: ['--disable-blink-features=AutomationControlled'],
      // let Ctrl+C and the Stop button end Traktor at once; Chrome closes along with it
      handleSIGINT: false,
      handleSIGTERM: false,
      handleSIGHUP: false,
    })
    .catch((error: Error) => {
      if (/ProcessSingleton|already in use|existing browser session/i.test(error.message)) {
        throw new Error('Traktor\'s Chrome window is already open. Wait for the other scrape to finish, or stop it')
      }

      // Playwright's wording when the browser isn't installed
      if (/distribution 'chrome' is not found/i.test(error.message)) {
        throw new Error('Google Chrome is needed. Install it from https://www.google.com/chrome and try again')
      }

      throw error
    })

  let closed = false
  context.on('close', () => (closed = true))
  let page = context.pages()[0] ?? (await context.newPage())

  async function goto(url: string) {
    if (closed) throw new Error('the browser window was closed')
    // only the tab was closed, so open another
    if (page.isClosed()) page = await context.newPage()
    return page.goto(url, {waitUntil: 'domcontentloaded', timeout: 60_000})
  }

  return {
    async load(url) {
      let status: number | undefined
      const response = await goto(url)
      status = response?.status()
      try {
        // the site may show a holding page first and reload into the results
        await page.waitForSelector('.listing-wrapper', {state: 'attached', timeout: 60_000})
      } catch (error) {
        if (page.isClosed()) throw new Error('the browser tab was closed')
        if ((error as Error).name !== 'TimeoutError') throw error
        throw new Error(`no listings appeared within 60 seconds (the site first answered ${status})`)
      }

      await page.waitForLoadState('domcontentloaded')
      return page.content()
    },
    async show(url) {
      await goto(url)
    },
    address: () => page.url(),
    async close() {
      await context.close()
    },
  }
}
