import { createReadStream, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { WebSocketServer, WebSocket } from 'ws'
import { attributes, createIssuer } from './anoncreds.js'
import {
  account, authenticatePasskey, authenticationOptions, config, isLocked,
  registerPasskey, registrationOptions, RequestError, requireOperator, skipPasskey,
} from './auth.js'
import * as issuance from './issuance.js'
import { exportIdentityVc } from './identity-vc.js'
import * as presentations from './presentations.js'
import {
  activeSchema, queuePublication, readiness, registryEvents, registryInfo, registryStatus, registryTransaction,
  schemas, startRegistry,
} from './registry.js'
import { credentialRevoked, tailsFile } from './revocation.js'
import { store } from './store.js'

if (!store.data.issuer) store.update((state) => { state.issuer = createIssuer() })

function walletView(account, token) {
  const wallet = store.data.wallets[account.id]
  const locked = isLocked(account.id, token)
  return {
    email: account.email, name: account.name, wallet_id: account.id, wallet_ready: Boolean(wallet?.ready),
    has_credential: Boolean(wallet?.credential), has_passkey: Boolean(wallet?.passkey),
    credential_revoked: credentialRevoked(store.data.issuer, wallet),
    wallet_locked: locked, identity: locked ? null : wallet?.identity ?? null,
  }
}

function asAccount(action, needsUnlock = false) {
  return async (input, auth) => {
    const user = await account(auth.token)
    if (needsUnlock && isLocked(user.id, auth.walletUnlock)) throw new RequestError(403, 'Ví đang khóa; cần xác thực passkey')
    return action(user, input, auth.walletUnlock)
  }
}

const asOperator = (action) => (input, auth) => {
  requireOperator(auth.issuerToken)
  return action(input)
}

const methods = new Map(Object.entries({
  'system.config': () => config,
  'registry.schema': activeSchema,
  'registry.schemas': schemas,
  'registry.info': registryInfo,
  'registry.events': registryEvents,
  'registry.tx': registryTransaction,
  'ekyc.lookup': asAccount((_user, input) => issuance.ekycLookup(input)),
  'ekyc.demoRecord': asAccount(issuance.demoRecord),
  'wallet.me': asAccount((user, _input, token) => walletView(user, token)),
  'wallet.submitIssuance': asAccount(issuance.submit, true),
  'wallet.currentIssuance': asAccount(issuance.current, true),
  'wallet.getIssuance': asAccount(issuance.get, true),
  'wallet.cancelIssuance': asAccount(issuance.cancel, true),
  'wallet.completeIssuance': asAccount(issuance.complete, true),
  'wallet.exportW3c': asAccount(exportIdentityVc, true),
  'passkey.registerOptions': asAccount(registrationOptions),
  'passkey.register': asAccount(registerPasskey),
  'passkey.loginOptions': asAccount(authenticationOptions),
  'passkey.login': asAccount(authenticatePasskey),
  'passkey.skip': asAccount(skipPasskey),
  'issuer.list': asOperator(issuance.queue),
  'issuer.inspect': asOperator(issuance.inspect),
  'issuer.approve': asOperator(issuance.approve),
  'issuer.reject': asOperator(issuance.reject),
  'issuer.revoke': asOperator(issuance.revoke),
  'issuer.registry': asOperator(registryStatus),
  'issuer.publish': asOperator(queuePublication),
  'verifier.login': asAccount((user) => ({ authorized: Boolean(user.org), org_name: user.org, email: user.email })),
  'presentation.create': asAccount(presentations.create),
  'presentation.list': asAccount(presentations.list),
  'presentation.get': asAccount(presentations.get),
  'presentation.open': asAccount(presentations.open),
  'presentation.approve': asAccount(presentations.approve, true),
  'presentation.decline': asAccount(presentations.decline),
}))

const staticRoot = resolve(process.env.STATIC_DIR || 'frontend/dist')
const types = {
  '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff': 'font/woff', '.woff2': 'font/woff2',
}

function serveTails(pathname, request, response) {
  const file = tailsFile(decodeURIComponent(pathname.slice('/tails/'.length)))
  const info = file && statSync(file, { throwIfNoEntry: false })
  if (!info?.isFile()) {
    response.writeHead(404).end()
    return
  }
  response.writeHead(200, {
    'Content-Type': 'application/octet-stream', 'Content-Length': info.size, 'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
  })
  if (request.method === 'HEAD') response.end()
  else createReadStream(file).on('error', () => response.destroy()).pipe(response)
}

const server = createServer(async (request, response) => {
  let pathname
  try {
    pathname = new URL(request.url, 'http://localhost').pathname
  } catch {
    response.writeHead(400).end()
    return
  }
  if ((request.method === 'GET' || request.method === 'HEAD') && pathname === '/healthz') {
    response.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok')
    return
  }
  if ((request.method === 'GET' || request.method === 'HEAD') && pathname === '/readyz') {
    const state = await readiness()
    response.writeHead(state.ready ? 200 : 503, { 'Content-Type': 'application/json' }).end(JSON.stringify(state))
    return
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  if (pathname.startsWith('/tails/')) {
    try {
      serveTails(pathname, request, response)
    } catch {
      response.writeHead(400).end()
    }
    return
  }
  let path
  try {
    path = resolve(staticRoot, `.${decodeURIComponent(pathname)}`)
  } catch {
    response.writeHead(400).end()
    return
  }
  if (path !== staticRoot && !path.startsWith(staticRoot + sep)) {
    response.writeHead(404).end()
    return
  }
  if (!extname(path) && !/^\/(?:api(?:\/|$)|rpc(?:\/|$)|handoff(?:\/|$))/.test(pathname)) path = resolve(staticRoot, 'index.html')
  let file
  try {
    file = statSync(path, { throwIfNoEntry: false })
  } catch {
    response.writeHead(404).end()
    return
  }
  if (!file?.isFile()) {
    response.writeHead(404).end()
    return
  }
  response.writeHead(200, {
    'Content-Type': types[extname(path)] || 'application/octet-stream',
    'Content-Length': file.size,
    'X-Content-Type-Options': 'nosniff',
  })
  if (request.method === 'HEAD') response.end()
  else createReadStream(path).on('error', () => response.destroy()).pipe(response)
})

const websocket = new WebSocketServer({ noServer: true, maxPayload: 32 * 1024 })
const peers = new Map()
const handoffTypes = new Set(['connected', 'front-captured', 'back-captured', 'face-captured', 'done'])
const sessionIdPattern = /^\/handoff\/([a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12})$/i

function send(socket, message) {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message))
}

function connectRpc(socket) {
  let inProgress = 0
  socket.on('message', async (bytes, binary) => {
    let message
    try {
      if (binary) throw new Error()
      message = JSON.parse(bytes.toString())
    } catch {
      send(socket, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON không hợp lệ' } })
      return
    }
    const id = message?.id
    const input = message?.params?.input
    const auth = message?.params?.auth
    const isObject = (value) => value && typeof value === 'object' && !Array.isArray(value)
    let error
    if (message?.jsonrpc !== '2.0' || typeof message.method !== 'string' || typeof id !== 'string' ||
        id.length > 100 || !isObject(input) || !isObject(auth)) {
      error = { code: -32600, message: 'RPC request không hợp lệ' }
    } else if (!methods.has(message.method)) {
      error = { code: -32601, message: 'Không có thao tác này' }
    } else if (inProgress >= 8) {
      error = { code: -32000, message: 'Quá nhiều thao tác đồng thời', data: { status: 429 } }
    }
    if (error) {
      send(socket, { jsonrpc: '2.0', id: typeof id === 'string' ? id : null, error })
      return
    }
    inProgress++
    try {
      const result = await methods.get(message.method)(input, auth)
      send(socket, { jsonrpc: '2.0', id, result })
    } catch (failure) {
      if (!(failure instanceof RequestError)) console.error('RPC failed', message.method)
      send(socket, {
        jsonrpc: '2.0', id,
        error: failure instanceof RequestError
          ? { code: -32000, message: failure.message, data: { status: failure.code } }
          : { code: -32603, message: 'Không thể thực hiện thao tác' },
      })
    } finally {
      inProgress--
    }
  })
}

function connectHandoff(socket, id) {
  const group = peers.get(id) || new Set()
  if (group.size >= 2) {
    socket.close(1008)
    return
  }
  peers.set(id, group.add(socket))
  const timer = setTimeout(() => socket.close(1000), 15 * 60_000)
  timer.unref()
  socket.on('close', () => {
    clearTimeout(timer)
    group.delete(socket)
    if (!group.size) peers.delete(id)
  })
  socket.on('message', (bytes, binary) => {
    if (binary || bytes.length > 4096) return
    let event
    try { event = JSON.parse(bytes.toString()) } catch { return }
    if (!handoffTypes.has(event?.type)) return
    const payload = { type: event.type }
    if (event.type === 'front-captured') {
      payload.fields = Object.fromEntries(attributes.flatMap((name) => {
        const value = event.fields?.[name]
        return typeof value === 'string' && value.length <= 500 ? [[name, value]] : []
      }))
    }
    for (const peer of group) if (peer !== socket) send(peer, payload)
  })
}

server.on('upgrade', (request, raw, head) => {
  const pathname = request.url
  const handoff = sessionIdPattern.exec(pathname)
  if (pathname !== '/rpc' && !handoff) {
    raw.destroy()
    return
  }
  if (request.headers.origin) {
    try {
      const origin = new URL(request.headers.origin)
      if (!['http:', 'https:'].includes(origin.protocol) || origin.host !== request.headers.host) {
        raw.destroy()
        return
      }
    } catch {
      raw.destroy()
      return
    }
  }
  websocket.handleUpgrade(request, raw, head, (socket) => {
    socket.on('error', () => socket.terminate())
    if (handoff) connectHandoff(socket, handoff[1])
    else connectRpc(socket)
  })
})

server.listen(Number(process.env.PORT || 8000), process.env.HOST || '0.0.0.0', () => {
  console.log(`Hust Identify listening on port ${server.address().port}`)
  startRegistry()
})
