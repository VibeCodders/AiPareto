import { expect, it } from 'vitest'
import { parseDraft } from './numberDraft'

it('leaves the value alone while the field is empty', () => {
  expect(parseDraft('', 1)).toBeNull()
  expect(parseDraft('500', 1)).toBe(500)
  expect(parseDraft('0', 1)).toBe(1)
})
