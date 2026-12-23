import { expect, it } from 'vitest'
import { familyRows } from './familyData'
import type { Model } from './types'

const m = (o: Partial<Model>) => ({ aaName: 'A', family: 'F', openWeights: false, intelligenceIndex: null, inputPerM: 1, outputPerM: 1, ...o }) as Model

it('summarises every family, variants counting as one model', () => {
  const rows = familyRows([
    m({ aaName: 'Q (low)', family: 'Unscored' }),
    m({ aaName: 'X (low)', intelligenceIndex: 10 }),
    m({ aaName: 'X (max)', intelligenceIndex: 20 }),
    m({ aaName: 'Y', openWeights: true, inputPerM: 3, outputPerM: 3 }),
  ])
  expect(rows.map((r) => r.family)).toEqual(['F', 'Unscored'])
  expect(rows[0]).toMatchObject({ models: 2, open: 1, best: 20, medianPrice: 2 })
  expect(rows[1].best).toBeNull()
})
