import {app, BaseWindow, dialog, ipcMain, Menu, nativeTheme, Notification, powerSaveBlocker, shell, Tray, WebContentsView} from 'electron'
import {once} from 'node:events'
import {mkdirSync} from 'node:fs'
import type {Server} from 'node:http'
import type {AddressInfo} from 'node:net'
import path from 'node:path'

import type {Rectangle, Settings, Target} from './api'
import {getFiletype, getRunsDirectory, getTheme, setFiletype, setRunsDirectory, setTheme, Theme, THEMES} from './config'
import {exportAs} from './export'
import {findRun, isRunning, newRun, Run, runFolder, saveRun} from './runs'
import {scrape} from './scrape'
import {searchParams} from './search'
import {createSiteView, load, SiteView} from './site'
import {createViewer, Launch} from './viewer'

const HOME_PAGE = 'https://www.machinerypete.com/auction_results?category=tractors&sort_term=auction_listing_sold_date_recent_first&limit=72'
const RELEASES = 'https://github.com/ahuggins/traktor/releases/latest'

// the site is shown a plain Chrome, without the app and Electron names
app.userAgentFallback = app.userAgentFallback.replace(/ (traktor|Electron)\/\S+/gi, '')

// for trying things out without touching the real runs folder
let directory = process.env.TRAKTOR_RUNS || getRunsDirectory()

let window: BaseWindow
let page: WebContentsView
let server: Server | undefined
let base: string
/** the view being scraped, the one for looking at a run's search, and the one for setting up a new run */
let scrapeView: SiteView, runView: SiteView, newView: SiteView
/** the run whose search runView holds */
let openedRun: string | null = null
/** what the page asked to see, and where */
let target: Target | null = null
let bounds: Rectangle
/** the site view showing now */
let active: SiteView | null = null
/** name of the run being scraped */
let scraping: string | null = null
let queue = Promise.resolve() // one scrape at a time in the site view
/** set once the app is really on its way out, so closing the window no longer just hides it */
let quitting = false

function showWindow() {
  if (!window) return
  if (window.isMinimized()) window.restore()
  window.show()
}

/** the menu bar icon, only there while a run is going */
let tray: Tray | undefined

/** Shows how far the run has got on the Dock icon and in the menu bar */
function showProgress(run: Run) {
  const {completed, expected} = run.pages
  const pages = expected ? `Page ${completed} of ${expected}` : 'Starting…'
  const listings = `${run.listings.saved.toLocaleString()} listings saved`
  // above 1 is a bar that only says something is happening
  window.setProgressBar(expected ? completed / expected : 2)

  const items: Electron.MenuItemConstructorOptions[] = [
    {label: pages, enabled: false},
    {label: listings, enabled: false},
  ]
  app.dock?.setMenu(Menu.buildFromTemplate(items))
  tray ??= new Tray(path.join(__dirname, '../build/trayTemplate.png'))
  tray.setToolTip(`Traktor\n${pages}\n${listings}`)
  tray.setContextMenu(Menu.buildFromTemplate([...items, {type: 'separator'}, {label: 'Show Traktor', click: showWindow}]))
}

function clearProgress() {
  window.setProgressBar(-1)
  app.dock?.setMenu(Menu.buildFromTemplate([]))
  tray?.destroy()
  tray = undefined
}

/** kept until dealt with, or a click on one could go unheard */
const notifications = new Set<Notification>()

/** Tells the user a run needs them, whatever they are doing. Clicking it shows the run */
function notify(run: Run, message: string, body: string) {
  // in case notifications are turned off, or the Mac won't deliver them
  app.dock?.bounce('critical')
  const notification = new Notification({title: message, body: run.label ? `${run.label}: ${body}` : body})
  notifications.add(notification)
  notification.on('click', () => {
    notifications.delete(notification)
    showWindow()
    page.webContents.send('open-run', run.name)
  })
  notification.on('show', () => console.log(`Notification shown: ${message}`))
  notification.on('failed', (_, error) => console.log(`Notification failed: ${error}`))
  notification.show()
}

/** The viewer calls this to start or resume a run. Returns a way to stop it */
const launch: Launch = (name, done) => {
  const controller = new AbortController()
  const {signal} = controller

  queue = queue.then(async () => {
    if (signal.aborted) return
    const run = findRun(directory, name)!
    scraping = name
    place()
    // long runs carry on when the computer would otherwise put the app to sleep
    const awake = powerSaveBlocker.start('prevent-app-suspension')
    showProgress(run)
    try {
      await scrape(run, {
        directory,
        load: (url, problem) => load(scrapeView, url, signal, message => {
          problem?.(message)
          // the user is needed, so a closed window comes back
          if (message) {
            showWindow()
            notify(run, 'Traktor needs you', message)
          }
        }),
        log: message => {
          console.log(message)
          // the run's counts are brought up to date just after this is said
          setImmediate(() => {
            if (scraping === run.name) showProgress(run)
          })
        },
        exportFile: jsonl => exportAs(jsonl, getFiletype()),
      })
      if (!signal.aborted) done(null)
    } catch (error) {
      if (!signal.aborted) {
        done((error as Error).message)
        notify(run, 'A run stopped with an error', (error as Error).message)
      }
    }

    powerSaveBlocker.stop(awake)
    scraping = null
    if (!window.isDestroyed()) clearProgress()
    place()
  }).catch(error => {
    // one broken run mustn't block the ones after it
    scraping = null
    done((error as Error).message)
  })

  return () => controller.abort()
}

/** Serves the runs page over the folder in use. The port is kept, so the open page carries on */
async function serve() {
  const port = server ? (server.address() as AddressInfo).port : 0
  if (server) {
    server.closeAllConnections()
    await new Promise(resolve => server!.close(resolve))
  }

  server = createViewer(directory, launch)
  await once(server.listen(port, '127.0.0.1'), 'listening')
  base = `http://localhost:${(server.address() as AddressInfo).port}`
}

/** Returns the new run's name, or why it couldn't start */
async function startRun(params: URLSearchParams) {
  const run = newRun(params)
  saveRun(directory, run)
  const response = await fetch(`${base}/api/runs/${encodeURIComponent(run.name)}/resume`, {method: 'POST', headers: {'x-traktor': 'resume'}})
  return response.ok ? {name: run.name} : {error: await response.text()}
}

/** The run of that name, unless something is still writing to it */
function idleRun(name: string): {run: Run; error?: undefined} | {error: string} {
  const run = findRun(directory, name)
  if (!run) return {error: 'That run is no longer there'}
  // a stopped scrape takes a few seconds to let go
  if (scraping === name || isRunning(run)) return {error: 'That run is still going. Stop it, or try again in a moment'}
  return {run}
}

/** The right-click menu on a run. Resolves with what was chosen */
function runMenu(name: string) {
  const enabled = !idleRun(name).error
  return new Promise(resolve => {
    const item = (label: string, choice: string) => ({label, enabled, click: () => resolve(choice)})
    const items: Electron.MenuItemConstructorOptions[] = [item('Rename', 'rename'), item('Delete…', 'delete')]
    if (!enabled) items.unshift({label: 'Stop the run first', enabled: false}, {type: 'separator'})
    // closing can be reported before the click is
    Menu.buildFromTemplate(items).popup({window: window as Electron.BrowserWindow, callback: () => setTimeout(resolve, 200, null)})
  })
}

function renameRun(name: string, label: string) {
  const found = idleRun(name)
  if (found.error !== undefined) return {error: found.error}
  found.run.label = String(label).trim() || undefined
  saveRun(directory, found.run)
  return {}
}

async function deleteRun(name: string) {
  const found = idleRun(name)
  if (found.error !== undefined) return {error: found.error}
  const {response} = await dialog.showMessageBox(window as Electron.BrowserWindow, {
    type: 'warning',
    message: 'Delete this run?',
    detail: `Its folder, with ${found.run.listings.saved} saved listings, moves to the Trash.`,
    buttons: ['Move to Trash', 'Cancel'],
    defaultId: 1,
    cancelId: 1,
  })
  if (response !== 0) return {}

  // it may have been resumed while the question was up
  const after = idleRun(name)
  if (after.error !== undefined) return {error: after.error}
  try {
    await shell.trashItem(runFolder(directory, after.run.name))
  } catch (error) {
    return {error: `Could not delete it: ${(error as Error).message}`}
  }

  // so the site view doesn't keep the deleted run's page
  if (openedRun === name) openedRun = null
  return {}
}

const settings = (): Settings => ({directory, csv: getFiletype() === 'csv', theme: getTheme()})

async function chooseFolder() {
  if (scraping) return {...settings(), error: 'A run is going. Wait for it to finish, or stop it'}
  const {canceled, filePaths} = await dialog.showOpenDialog(window as Electron.BrowserWindow, {
    message: 'Choose where new runs are saved',
    buttonLabel: 'Save runs here',
    defaultPath: directory,
    properties: ['openDirectory', 'createDirectory'],
  })
  if (canceled) return settings()

  try {
    mkdirSync(filePaths[0], {recursive: true})
    setRunsDirectory(filePaths[0])
  } catch (error) {
    return {...settings(), error: (error as Error).message}
  }

  directory = filePaths[0]
  await serve()
  return settings()
}

/** Shows the runs folder in Finder */
async function openFolder() {
  try {
    // there is none until the first run
    mkdirSync(directory, {recursive: true})
  } catch (error) {
    return {error: (error as Error).message}
  }

  const error = await shell.openPath(directory)
  return error ? {error} : {}
}

/** Tells the page how the showing site view stands */
function update() {
  if (!active || page.webContents.isDestroyed()) return
  const url = active.webContents.getURL()
  page.webContents.send('site-state', {url, canScrape: Boolean(searchParams(url)), waiting: active.waiting, live: active === scrapeView})
}

/** Puts a run's search in the view for looking at runs, unless it is there already */
function openRun(run: string, url: string) {
  if (openedRun === run) return
  openedRun = run
  runView.webContents.loadURL(url).catch(() => {})
}

/** Shows whichever site view the page is asking for, where it asked for it */
function place() {
  if (page.webContents.isDestroyed()) return
  let next: SiteView | null = null
  if (target) next = target.run === null ? newView : target.run === scraping ? scrapeView : runView
  if (next === runView) openRun(target!.run!, target!.url!)

  active = next
  for (const view of [scrapeView, runView, newView]) view.setVisible(view === active)
  if (active) active.setBounds(bounds)
  update()
}

function buildMenu() {
  const current = () => (active ?? page).webContents
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {label: app.name, submenu: [
      {role: 'about'},
      {label: 'Get the Latest Version…', click: () => shell.openExternal(RELEASES)},
      {type: 'separator'},
      {label: 'Settings…', accelerator: 'CmdOrCtrl+,', click: () => page.webContents.send('open-settings')},
      {type: 'separator'},
      {role: 'hide'},
      {role: 'hideOthers'},
      {role: 'unhide'},
      {type: 'separator'},
      {role: 'quit'},
    ]},
    {role: 'editMenu'},
    {label: 'View', submenu: [
      {label: 'Reload', accelerator: 'CmdOrCtrl+R', click: () => current().reload()},
      {label: 'Back', accelerator: 'CmdOrCtrl+[', click: () => current().navigationHistory.goBack()},
    ]},
    {role: 'windowMenu'},
  ]))
}

function handleMessages() {
  ipcMain.on('site-show', (_, next: Target | null, rectangle?: Rectangle) => {
    target = next
    if (rectangle) {
      const {x, y, width, height} = rectangle
      bounds = {x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height)}
    }

    place()
  })
  ipcMain.on('site-preload', (_, run: string, url: string) => openRun(run, url))
  ipcMain.on('site-ask', update)
  ipcMain.on('site-back', () => active?.webContents.navigationHistory.goBack())
  ipcMain.on('site-reload', () => active?.webContents.reload())
  ipcMain.handle('site-scrape', () => {
    const params = searchParams(newView.webContents.getURL())
    if (!params) return {error: 'That is not a page of auction results'}
    if (scraping) return {error: 'A scrape is already running'}
    return startRun(params)
  })
  ipcMain.handle('run-menu', (_, name: string) => runMenu(name))
  ipcMain.handle('rename-run', (_, name: string, label: string) => renameRun(name, label))
  ipcMain.handle('delete-run', (_, name: string) => deleteRun(name))
  ipcMain.handle('open-folder', openFolder)
  ipcMain.handle('settings', settings)
  ipcMain.handle('choose-folder', chooseFolder)
  ipcMain.handle('set-csv', (_, csv: boolean) => {
    setFiletype(csv ? 'csv' : 'jsonl')
    return settings()
  })
  ipcMain.handle('set-theme', (_, theme: Theme) => {
    if (THEMES.includes(theme)) {
      setTheme(theme)
      nativeTheme.themeSource = theme
    }

    return settings()
  })
}

async function createWindow() {
  // the packaged app has its icon built in; run from the code, the Dock would show Electron's
  if (!app.isPackaged) app.dock?.setIcon(path.join(__dirname, '../build/icon.png'))
  // this is what the page's prefers-color-scheme answers with, and what menus and dialogs look like
  nativeTheme.themeSource = getTheme()
  window = new BaseWindow({width: 1280, height: 900, minWidth: 900, minHeight: 600, title: 'Traktor'})
  page = new WebContentsView({webPreferences: {preload: path.join(__dirname, 'preload.js')}})
  window.contentView.addChildView(page)
  const layout = () => {
    const [width, height] = window.getContentSize()
    page.setBounds({x: 0, y: 0, width, height})
  }

  window.on('resize', layout)
  layout()
  // added after the page, so they sit on top of it
  ;[scrapeView, runView, newView] = [0, 1, 2].map(() => {
    const view = createSiteView(update)
    window.contentView.addChildView(view)
    return view
  })

  // listing links open in the everyday browser
  page.webContents.setWindowOpenHandler(({url}) => {
    if (/^https?:/.test(url)) shell.openExternal(url)
    return {action: 'deny'}
  })
  // as is usual on a Mac, the red button only puts the window away, and any run carries on
  window.on('close', event => {
    if (quitting) return
    event.preventDefault()
    if (!window.isFullScreen()) return window.hide()
    // hiding a full screen window would leave a black screen behind
    window.once('leave-full-screen', () => window.hide())
    window.setFullScreen(false)
  })

  buildMenu()
  handleMessages()
  // ready before it is asked for, as the site is slow to arrive
  newView.webContents.loadURL(HOME_PAGE).catch(() => {})
  await serve()
  await page.webContents.loadURL(base)
}

// a second copy would fight over the site's saved data
if (app.requestSingleInstanceLock()) {
  app.on('second-instance', showWindow)
  // a click on the Dock icon
  app.on('activate', showWindow)
  app.on('before-quit', event => {
    if (scraping) {
      showWindow()
      const answer = dialog.showMessageBoxSync(window as Electron.BrowserWindow, {
        type: 'warning',
        message: 'A run is still going',
        detail: 'Quitting stops it. You can resume it next time.',
        buttons: ['Keep Running', 'Quit'],
        defaultId: 0,
        cancelId: 0,
      })
      if (answer === 0) return event.preventDefault()
    }

    quitting = true
  })
  app.whenReady().then(createWindow)
} else {
  app.quit()
}
