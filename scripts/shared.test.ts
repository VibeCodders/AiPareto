// @vitest-environment node
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, it } from 'vitest'
import { get } from './shared.mts'

it('times out while the body is still arriving', async () => {
  const server = createServer((_, res) => {
    res.writeHead(200)
    res.write('partial')
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  const { port } = server.address() as AddressInfo
  await expect(get(`http://127.0.0.1:${port}`, { timeout: 200, retries: 1 })).rejects.toThrow(/abort|timeout/i)
  server.closeAllConnections()
  server.close()
}, 3000)
