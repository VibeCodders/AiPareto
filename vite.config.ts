/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { estimatesPlugin, localHeadPlugin } from './scripts/estimates-plugin.mts'

export default defineConfig({
  plugins: [react(), estimatesPlugin(), localHeadPlugin()],
  base: './',
  test: {
    // Node by default; the DOM-reliant suites opt into jsdom per file via a @vitest-environment comment.
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/data/**', 'src/vite-env.d.ts'],
      // Global floor so the CI Coverage step fails on coverage regressions.
      thresholds: {
        statements: 75,
        branches: 68,
        functions: 78,
        lines: 80,
      },
    },
  },
  // Unknown paths must 404 instead of falling back to index.html.
  appType: 'mpa',
  build: {
    rollupOptions: {
      input: ['index', 'families', 'cost', 'local', 'trends', 'table', 'compare', 'model'].map((p) => `${p}.html`),
      output: {
        // Split the heavy charting library so it can be cached independently
        // and doesn't delay first paint of the rest of the app.
        manualChunks: {
          recharts: ['recharts'],
        },
      },
    },
  },
})
