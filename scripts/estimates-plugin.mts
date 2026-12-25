/** Serves `virtual:estimates`: the missing-value estimates of models.json, computed while building. */
import fs from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'
import { estimatePatches } from '../src/estimatePatch.ts'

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
