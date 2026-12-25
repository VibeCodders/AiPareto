/// <reference types="vite/client" />

declare module 'virtual:estimates' {
  const patches: import('./estimatePatch').EstimatePatch[]
  export default patches
}

declare module 'virtual:local-head' {
  const file: import('./localFormat').LocalFile
  export default file
  export const summary: import('./localSummary').LocalSummary
}
