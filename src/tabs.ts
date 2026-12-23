/** Home page tabs, kept in the URL hash so filter query strings stay unchanged. */
export const TABS = ['overview', 'families', 'cost', 'local', 'trends', 'table'] as const
export type Tab = (typeof TABS)[number]

/** Without a hash, shared links that carry filters open the cost chart, as before. */
export function initialTab(hash: string, search: string): Tab {
  const fromHash = hash.slice(1) as Tab
  if (TABS.includes(fromHash)) return fromHash
  const hasFilters = [...new URLSearchParams(search).keys()].some((k) => k !== 'lang' && k !== 'theme')
  return hasFilters ? 'cost' : 'overview'
}
