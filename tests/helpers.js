import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { WebSocket } from 'ws'

const baseEnv = {
  HOST: '127.0.0.1', PORT: '0', GOOGLE_CLIENT_ID: '', VERIFIER_TRUSTED_DOMAINS_JSON: '{"demo.local":"Test Verifier"}',
  ISSUER_PORTAL_TOKEN: 'test-issuer', CREDO_STORE_KEY: 'test-key-only', CHAIN_RPC_URL: '', CHAIN_ID: '',
  CHAIN_NAME: '', CHAIN_EXPLORER_URL: '', SEPOLIA_RPC_URL: '', CREDENTIAL_REGISTRY_ADDRESS: '', ISSUER_PRIVATE_KEY: '',
  ANONCREDS_ISSUER_ID: '', PUBLIC_URL: '',
}

/** Khởi động backend thật trong tiến trình con. `env` ghi đè cấu hình, `dir` dùng lại DATA_DIR có sẵn. */
export async function startServer(t, { env = {}, dir } = {}) {
  const dataDir = dir ?? await mkdtemp(join(tmpdir(), 'nxcred-test-'))
  const child = spawn(process.execPath, ['backend/server.js'], {
    env: { ...process.env, ...baseEnv, DATA_DIR: dataDir, ...env }, stdio: ['ignore', 'pipe', 'pipe'],
  })
  let log = ''
  child.stderr.setEncoding('utf8')
  child.stderr.on('data', (text) => { log += text })
  const stop = async () => {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill()
      await once(child, 'exit')
    }
  }
  t.after(async () => {
    await stop()
    if (!dir) await rm(dataDir, { recursive: true, force: true })
  })
  let base
  for await (const line of createInterface({ input: child.stdout })) {
    const port = /^Hust Identify listening on port (\d+)$/.exec(line)?.[1]
    if (port) {
      base = `http://127.0.0.1:${port}`
      break
    }
  }
  assert.ok(base, log)
  return { base, dataDir, stop, log: () => log }
}

export async function connect(t, base) {
  const socket = new WebSocket(base.replace(/^http/, 'ws') + '/rpc')
  t.after(() => socket.terminate())
  await once(socket, 'open')
  let sequence = 0
  return async function rpc(method, input, auth) {
    const id = String(++sequence)
    const reply = once(socket, 'message')
    socket.send(JSON.stringify({ jsonrpc: '2.0', id, method, params: { input, auth } }))
    const [bytes] = await reply
    const response = JSON.parse(bytes.toString())
    assert.equal(response.id, id)
    if (response.error) throw Object.assign(new Error(response.error.message), { status: response.error.data?.status })
    return response.result
  }
}

export async function waitFor(check, { timeout = 90_000, interval = 500 } = {}) {
  const deadline = Date.now() + timeout
  let last
  while (Date.now() < deadline) {
    try {
      last = await check()
      if (last) return last
    } catch (error) {
      last = error
    }
    await new Promise((resolve) => setTimeout(resolve, interval))
  }
  throw new Error(`Hết thời gian chờ: ${last?.message ?? last}`)
}
