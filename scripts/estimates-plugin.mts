/** Serves `virtual:estimates`: the missing-value estimates of models.json, computed while building. */
import fs from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'
import { estimatePatches } from '../src/estimatePatch.ts'
import { decodeLocal, encodeLocal } from '../src/localFormat.ts'
import { localRows } from '../src/localData.ts'
import { summarize } from '../src/localSummary.ts'

const ID = 'virtual:estimates'

export function estimatesPlugin(): Plugin {
  const file = path.resolve(import.meta.dirname, '..', 'src', 'data', 'models.json')
  return {
    name: 'estimates',
    resolveId: (id) => (id === ID ? `\0${ID}` : undefined),
    load(id) {
      if (id !== `\0${ID}`) return
      this.addWatchFile(file)
      const patches = estimatePatches(JSON.parse(fs.readFileSync(file, 'utf8')))
      // A JSON string parses much faster than the same literal in JavaScript.
      return `export default JSON.parse(${JSON.stringify(JSON.stringify(patches))})`
    },
  }
}

const HEAD_ID = 'virtual:local-head'
const HEAD_SIZE = 1000

/**
 * Serves `virtual:local-head`: the most downloaded repos, shown while the whole list arrives,
 * and the summary of all of them.
 */
export function localHeadPlugin(): Plugin {
  const file = path.resolve(import.meta.dirname, '..', 'src', 'data', 'local.json')
  return {
    name: 'local-head',
    resolveId: (id) => (id === HEAD_ID ? `\0${HEAD_ID}` : undefined),
    load(id) {
      if (id !== `\0${HEAD_ID}`) return
      this.addWatchFile(file)
      const modelsFile = path.join(path.dirname(file), 'models.json')
      this.addWatchFile(modelsFile)
      const data = decodeLocal(JSON.parse(fs.readFileSync(file, 'utf8')))
      const repos = [...data.repos].sort((a, b) => b.downloads - a.downloads).slice(0, HEAD_SIZE)
      const summary = summarize(localRows(data.repos, JSON.parse(fs.readFileSync(modelsFile, 'utf8'))), data.fetchedAt)
      return `export default JSON.parse(${JSON.stringify(encodeLocal({ ...data, repos }))})\nexport const summary = JSON.parse(${JSON.stringify(JSON.stringify(summary))})`
    },
  }
}
