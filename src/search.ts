/** The search filters in a results page address, or null if it isn't one */
export function searchParams(address: string): URLSearchParams | null {
  const url = URL.canParse(address) ? new URL(address) : null
  const valid = url && /(^|\.)machinerypete\.com$/.test(url.hostname) && url.pathname === '/auction_results'
  return valid ? url.searchParams : null
}

/**
 * Whether a results page address has no filters beyond those of the link Traktor gives (tractors), which usually
 * means no filters were chosen. Sorting, paging and the form's own submit button don't count
 */
export function isUnfiltered(address: string): boolean {
  const params = searchParams(address)
  if (!params) return false

  return [...params].every(([name, value]) =>
    value === '' || ['limit', 'page', 'sort_term', 'manual_sort', 'commit'].includes(name) || (name === 'category' && value === 'tractors'))
}
