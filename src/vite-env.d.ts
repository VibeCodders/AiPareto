/// <reference types="vite/client" />

declare module 'virtual:estimates' {
  const patches: import('./estimatePatch').EstimatePatch[]
  export default patches
}
