import {WebContentsView} from 'electron'

import {isSiteError} from './scrape'

/** A view that shows Machinery Pete */
export type SiteView = WebContentsView & {
  /** there is nothing to show yet */
  waiting: boolean
}

export const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

const onSite = (url: string) => /(^|\.)machinerypete\.com$/.test(new URL(url).hostname)

/** changed is told whenever the view's address or loading state does */
export function createSiteView(changed: () => void): SiteView {
  // keeps working at full speed while hidden
  const view = Object.assign(new WebContentsView({webPreferences: {backgroundThrottling: false}}), {waiting: true})
  const contents = view.webContents
  view.setVisible(false)
  // hidden pages still need a size to lay themselves out
  view.setBounds({x: 0, y: 0, width: 1000, height: 700})

  // the site needs no camera, location, notifications or the like
  contents.session.setPermissionRequestHandler((_, permission, allow) => allow(false))
  contents.setWindowOpenHandler(({url}) => {
    if (onSite(url)) contents.loadURL(url)
    return {action: 'deny'}
  })
  contents.on('did-navigate-in-page', changed)

  // the site first answers with a blank holding page (status 247), then reloads into the real one
  let holding = false
  contents.on('did-navigate', (_, url, status) => {
    holding = status === 247
    changed()
  })
  contents.on('did-start-navigation', ({isMainFrame, isSameDocument}) => {
    if (!isMainFrame || isSameDocument) return
    view.waiting = true
    changed()
  })
  const arrived = () => {
    if (holding) return
    view.waiting = false
    changed()
  }

  contents.on('dom-ready', arrived)
  contents.on('did-fail-load', (_, code, description, url, isMainFrame) => {
    // -3 is one load taking over from another
    if (isMainFrame && code !== -3) arrived()
  })
  return view
}

const stopped = () => Object.assign(new Error('you pressed Stop'), {name: 'SitePageError'}) // that name means "don't retry"

export const SITE_ERROR = 'Machinery Pete is showing an error page. Open the run\'s Machinery Pete tab and press ⌘R'

/**
 * Opens a results page in the view and returns its HTML once the listings are there. If the site keeps showing its error
 * page, problem is told what the user can do, and told null once that is over
 */
export async function load(view: SiteView, url: string, signal: AbortSignal, problem: (message: string | null) => void = () => {}): Promise<string> {
  const contents = view.webContents
  const look = (): Promise<{listings: number; text: string; html: string} | null> => contents
    .executeJavaScript('({listings: document.querySelectorAll(".listing-wrapper").length, text: document.body.innerText, html: document.documentElement.outerHTML})')
    .catch(() => null) // between pages
  const open = () => contents.loadURL(url).catch(() => {}) // the site may reload over itself
  const pageNumber = (address: string) => new URL(address).searchParams.get('page')

  if (signal.aborted) throw stopped()
  open()
  let since = Date.now()
  let alerted = 0
  let reloaded = false
  try {
    for (;;) {
      await sleep(1000)
      if (signal.aborted) throw stopped()
      // don't read the previous page while the next one is still on its way
      const page = contents.isLoadingMainFrame() ? null : await look()
      const waited = Date.now() - since

      if (page?.listings && pageNumber(contents.getURL() || url) === pageNumber(url)) return page.html
      if (alerted && Date.now() - alerted > 30 * 60_000) {
        throw Object.assign(new Error('Machinery Pete kept showing its error page'), {name: 'SitePageError'})
      }

      const error = page && isSiteError(page.text)
      if (error && !reloaded) {
        // one quiet try before bothering anyone
        reloaded = true
        since = Date.now()
        open()
      } else if (error && !alerted) {
        alerted = since = Date.now()
        problem(SITE_ERROR)
      } else if (waited > 60_000) {
        if (!alerted) throw new Error('no listings appeared within 60 seconds')
        since = Date.now()
        open()
      }
    }
  } finally {
    if (alerted) problem(null)
  }
}
