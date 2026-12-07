type RpcAuth = { token?: string; walletUnlock?: string; issuerToken?: string }
type RpcResponse = { id: string; result?: unknown; error?: { message: string } }
type Pending = { resolve: (value: unknown) => void; reject: (error: Error) => void }

let connection: Promise<WebSocket> | undefined
const pending = new Map<string, Pending>()

function getConnection(): Promise<WebSocket> {
  if (connection) return connection
  connection = new Promise((resolve, reject) => {
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws'
    const socket = new WebSocket(`${protocol}://${window.location.host}/rpc`)
    const timeout = window.setTimeout(() => socket.close(), 8000)
    socket.addEventListener('open', () => {
      window.clearTimeout(timeout)
      resolve(socket)
    }, { once: true })
    socket.addEventListener('message', (event) => {
      let response: RpcResponse
      try { response = JSON.parse(event.data as string) as RpcResponse } catch { return }
      if (typeof response?.id !== 'string') return
      const request = pending.get(response.id)
      if (!request) return
      if (response.error) request.reject(new Error(response.error.message))
      else request.resolve(response.result)
    })
    socket.addEventListener('close', () => {
      window.clearTimeout(timeout)
      connection = undefined
      const error = new Error('Mất kết nối với máy chủ. Hãy thử lại.')
      reject(error)
      for (const request of pending.values()) request.reject(error)
    }, { once: true })
  })
  return connection
}

export async function rpcCall<T>(method: string, input: object = {}, auth: RpcAuth = {}): Promise<T> {
  const socket = await getConnection()
  if (socket.readyState !== WebSocket.OPEN) throw new Error('Mất kết nối với máy chủ. Hãy thử lại.')
  const id = crypto.randomUUID()
  try {
    return await new Promise<T>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('Máy chủ phản hồi quá chậm. Hãy thử lại.')), 30000)
      pending.set(id, {
        resolve: (value) => { window.clearTimeout(timeout); resolve(value as T) },
        reject: (error) => { window.clearTimeout(timeout); reject(error) },
      })
      socket.send(JSON.stringify({ jsonrpc: '2.0', id, method, params: { input, auth } }))
    })
  } finally {
    pending.delete(id)
  }
}
