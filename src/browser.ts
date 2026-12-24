import os from 'node:os'
import path from 'node:path'
import {chromium} from 'playwright-core'

/** Traktor's own Chrome profile, so your everyday browser is never touched */
const PROFILE = path.join(os.homedir(), '.traktor', 'chrome-profile')

export type Problem = (message: string | null) => void

export const SITE_ERROR = 'Machinery Pete is showing an error page. Refresh the page in Traktor\'s Chrome window'

/** The wording of the site's own error page */
export const isSiteError = (text: string) => /unknown error/i.test(text) && /back on track/i.test(text)

export interface Timing {
  /** how long a page may take, and how often the error page is reloaded */
  patienceMs: number
  /** how long to wait for the error page to go away before giving up */
  giveUpMs: number
  pollMs: number
}

const TIMING: Timing = {patienceMs: 60_000, giveUpMs: 30 * 60_000, pollMs: 1000}

const sameAddress = (a: string, b: string) => {
  const parts = (address: string) => {
    const url = new URL(address)
    url.searchParams.sort()
    return url.pathname + url.search
  }

  return parts(a) === parts(b)
}

export interface Browser {
  /**
   * Opens a results page and returns its HTML once the listings are there. If the site keeps showing its error page,
   * problem is told what the user can do, and told null once that is over
   */
  load: (url: string, problem?: Problem) => Promise<string>
  /** Shows a page for the user to work with */
  show: (url: string) => Promise<void>
  /** The address the window is on now */
  address: () => string
  close: () => Promise<void>
}

export async function openBrowser(timing: Timing = TIMING): Promise<Browser> {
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

  /** What the window has on it now */
  async function look(): Promise<'listings' | 'error' | 'loading'> {
    try {
      if (await page.locator('.listing-wrapper').count()) return 'listings'
      return isSiteError(await page.locator('body').innerText({timeout: timing.pollMs})) ? 'error' : 'loading'
    } catch {
      // between pages
      return 'loading'
    }
  }

  /** Waits for the listings, getting past the site's error page with the user's help */
  async function waitForListings(url: string, problem: Problem) {
    let status = (await goto(url))?.status()
    let since = Date.now()
    let reloaded = false
    let returned = false
    let alerted = 0

    const reload = async () => {
      // a failed reload is tried again later
      status = await goto(url).then(response => response?.status(), () => status)
      since = Date.now()
    }

    try {
      for (;;) {
        if (closed || page.isClosed()) throw new Error('the browser tab was closed')
        const found = await look()
        const waited = Date.now() - since

        if (found === 'listings') {
          // the error page's way back may lead somewhere else, so make sure this is still the page asked for
          if (!alerted || returned || sameAddress(page.url(), url)) return
          returned = true
          await reload()
        } else if (alerted && Date.now() - alerted > timing.giveUpMs) {
          throw Object.assign(new Error('Machinery Pete kept showing its error page'), {name: 'SitePageError'})
        } else if (found === 'error' && !reloaded) {
          // one quiet try before bothering anyone
          reloaded = true
          await reload()
        } else if (found === 'error' && !alerted) {
          alerted = since = Date.now()
          problem(SITE_ERROR)
          await page.bringToFront().catch(() => {})
        } else if (waited > timing.patienceMs) {
          if (!alerted) throw new Error(`no listings appeared within ${timing.patienceMs / 1000} seconds (the site first answered ${status})`)
          await reload()
        }

        await new Promise(resolve => setTimeout(resolve, timing.pollMs))
      }
    } finally {
      if (alerted) problem(null)
    }
  }

  return {
    async load(url, problem = () => {}) {
      // the site may show a holding page first and reload into the results
      await waitForListings(url, problem)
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
