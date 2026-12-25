import type {Desktop} from '../../src/api'

export type {Settings, SiteState, Target, Theme} from '../../src/api'

/** What the app adds to the page */
export const desktop = (window as unknown as {traktorApp: Desktop}).traktorApp
