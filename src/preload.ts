import {contextBridge, ipcRenderer} from 'electron'

import type {Desktop} from './api'

/** Calls callback for each message on a channel, until the returned function is called */
function listen<T>(channel: string, callback: (value: T) => void) {
  const listener = (_: unknown, value: T) => callback(value)
  ipcRenderer.on(channel, listener)
  return () => {
    ipcRenderer.removeListener(channel, listener)
  }
}

const desktop: Desktop = {
  show: (target, bounds) => ipcRenderer.send('site-show', target, bounds),
  preload: (run, url) => ipcRenderer.send('site-preload', run, url),
  back: () => ipcRenderer.send('site-back'),
  reload: () => ipcRenderer.send('site-reload'),
  scrape: () => ipcRenderer.invoke('site-scrape'),
  menu: run => ipcRenderer.invoke('run-menu', run),
  rename: (run, label) => ipcRenderer.invoke('rename-run', run, label),
  remove: run => ipcRenderer.invoke('delete-run', run),
  openFolder: () => ipcRenderer.invoke('open-folder'),
  settings: () => ipcRenderer.invoke('settings'),
  chooseFolder: () => ipcRenderer.invoke('choose-folder'),
  setCsv: csv => ipcRenderer.invoke('set-csv', csv),
  setTheme: theme => ipcRenderer.invoke('set-theme', theme),
  onState(callback) {
    const stop = listen('site-state', callback)
    // tell the newcomer how things stand
    ipcRenderer.send('site-ask')
    return stop
  },
  onOpenSettings: callback => listen('open-settings', callback),
  onOpenRun: callback => listen('open-run', callback),
}

contextBridge.exposeInMainWorld('traktorApp', desktop)
