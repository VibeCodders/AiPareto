/** The site's pages: each one is its own HTML file, sharing the same app and filter query string. */
export const TABS = ['overview', 'families', 'cost', 'local', 'trends', 'table', 'compare'] as const
export type Tab = (typeof TABS)[number]
/** The model page is reached by clicking a model, not from the menu. */
export type Page = Tab | 'model'

export function pageHref(page: Page, search: string): string {
  const file = page === 'overview' ? 'index.html' : `${page}.html`
  return search ? `${file}?${search}` : file
}

/**
 * Where an old single-page link (`?filters#tab`) lives now, or null to stay on the index.
 * Without a hash, filters on the bare site root open the cost chart, as they used to;
 * `index.html?…` is what the menu links to, so it never redirects on filters alone.
 */
export function legacyRedirect(pathname: string, hash: string, search: string): string | null {
  const params = new URLSearchParams(search)
  const hasFilters = [...params.keys()].some((k) => k !== 'lang' && k !== 'theme')
  const fromHash = TABS.find((t) => t === hash.slice(1))
  let page: Page | null = fromHash ?? (pathname.endsWith('/') && hasFilters ? 'cost' : null)
  if (page && params.get('sel')) page = 'model'
  return page && page !== 'overview' ? pageHref(page, params.toString()) : null
}
