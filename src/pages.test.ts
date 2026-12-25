import { describe, expect, it } from 'vitest'
import { legacyRedirect, pageHref } from './pages'

describe('pageHref', () => {
  it('maps pages to files and keeps the query', () => {
    expect(pageHref('overview', '')).toBe('index.html')
    expect(pageHref('table', 'metric=hle')).toBe('table.html?metric=hle')
  })
})

describe('legacyRedirect', () => {
  it('follows an old hash', () => {
    expect(legacyRedirect('/AiPareto/', '#local', '?metric=hle')).toBe('local.html?metric=hle')
    expect(legacyRedirect('/AiPareto/index.html', '#table', '')).toBe('table.html')
  })
  it('opens the cost chart for hash-less filtered links on the site root only', () => {
    expect(legacyRedirect('/AiPareto/', '', '?metric=hle')).toBe('cost.html?metric=hle')
    expect(legacyRedirect('/AiPareto/index.html', '', '?metric=hle')).toBeNull()
  })
  it('sends a selected model to its page', () => {
    expect(legacyRedirect('/', '#table', '?sel=x')).toBe('model.html?sel=x')
  })
  it('stays on the index otherwise', () => {
    expect(legacyRedirect('/', '', '?lang=en&theme=light')).toBeNull()
    expect(legacyRedirect('/', '#overview', '?metric=hle')).toBeNull()
    expect(legacyRedirect('/', '#nope', '')).toBeNull()
  })
})
