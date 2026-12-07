import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import {
  generateAuthenticationOptions, generateRegistrationOptions,
  verifyAuthenticationResponse, verifyRegistrationResponse,
} from '@simplewebauthn/server'
import { OAuth2Client } from 'google-auth-library'
import { persistedSecret, secretPath } from './secrets.js'
import { store } from './store.js'

export class RequestError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}

const googleClientId = process.env.GOOGLE_CLIENT_ID || ''
const google = new OAuth2Client(googleClientId)
const domains = {
  'ntq-solution.com.vn': 'NTQ Solution',
  ...JSON.parse(process.env.VERIFIER_TRUSTED_DOMAINS_JSON || '{}'),
}
const rpId = process.env.WEBAUTHN_RP_ID || 'localhost'
const defaultOrigins = rpId === 'localhost'
  ? `http://localhost:${process.env.PORT || 8000},http://localhost:5173,http://localhost:8080,https://localhost:8443`
  : `https://${rpId}`
const origins = (process.env.WEBAUTHN_ORIGIN || defaultOrigins).split(',').map((value) => value.trim()).filter(Boolean)
// Không có mã mặc định công khai: thiếu ISSUER_PORTAL_TOKEN thì sinh mã ngẫu nhiên lưu 0600 trong DATA_DIR.
const operatorToken = process.env.ISSUER_PORTAL_TOKEN || persistedSecret('operator.token', () => randomBytes(24).toString('base64url'))
if (!process.env.ISSUER_PORTAL_TOKEN) console.log(`Mã Issuer Portal được lưu tại ${secretPath('operator.token')}`)
const challenges = new Map()
const unlocks = new Map()

export const config = { google_client_id: googleClientId, verifier_domains: Object.keys(domains).sort() }

export async function account(token) {
  if (typeof token !== 'string' || token.length > 8192) throw new RequestError(401, 'Thiếu ID-token — hãy đăng nhập lại')
  let subject
  let email
  let name
  let hostedDomain
  if (token.startsWith('demo:') && !googleClientId) {
    const label = token.slice(5).trim() || 'demo'
    if (label.length > 200) throw new RequestError(401, 'Tên tài khoản demo không hợp lệ')
    subject = `demo:${label}`
    email = label.includes('@') ? label : `${label}@demo.local`
    name = label.split('@')[0]
    hostedDomain = email.split('@').at(-1)
  } else {
    if (!googleClientId) throw new RequestError(503, 'Máy chủ chưa cấu hình Google Sign-In')
    try {
      const payload = (await google.verifyIdToken({ idToken: token, audience: googleClientId })).getPayload()
      subject = payload.sub
      email = payload.email || ''
      name = payload.name || email
      hostedDomain = payload.email_verified ? payload.hd : undefined
    } catch {
      throw new RequestError(401, 'Phiên đăng nhập hết hạn hoặc không hợp lệ. Hãy đăng nhập lại.')
    }
  }
  const key = hostedDomain?.toLowerCase()
  const org = key && email.split('@').at(-1)?.toLowerCase() === key && Object.hasOwn(domains, key) ? domains[key] : null
  return { id: createHash('sha256').update(subject).digest('hex').slice(0, 16), email, name, org }
}

export function requireOperator(token) {
  if (!operatorToken) throw new RequestError(503, 'Chưa cấu hình ISSUER_PORTAL_TOKEN')
  const actual = Buffer.from(typeof token === 'string' ? token : '')
  const expected = Buffer.from(operatorToken)
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    throw new RequestError(401, 'Mã truy cập issuer không đúng')
  }
}

function setExpiring(map, key, value, ttl) {
  const now = Date.now()
  for (const [id, record] of map) if (record.expires <= now) map.delete(id)
  map.set(key, { ...value, expires: now + ttl })
}

function takeChallenge(id, purpose) {
  const key = `${id}:${purpose}`
  const record = challenges.get(key)
  challenges.delete(key)
  if (!record || record.expires <= Date.now()) throw new RequestError(400, 'Challenge hết hạn hoặc đã dùng; hãy thử lại')
  return record.challenge
}

export function isLocked(id, token) {
  if (!store.data.wallets[id]?.passkey) return false
  const session = unlocks.get(token)
  return !session || session.id !== id || session.expires <= Date.now()
}

function grant(id) {
  const token = randomBytes(32).toString('base64url')
  setExpiring(unlocks, token, { id }, 30 * 60_000)
  return { verified: true, unlock_token: token }
}

export async function registrationOptions(account) {
  if (store.data.wallets[account.id]?.passkey) throw new RequestError(409, 'Ví đã có passkey')
  const options = await generateRegistrationOptions({
    rpID: rpId, rpName: 'NX Cred', userID: new TextEncoder().encode(account.id),
    userName: account.email, userDisplayName: account.name,
    authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
    timeout: 60_000,
  })
  setExpiring(challenges, `${account.id}:register`, { challenge: options.challenge }, 5 * 60_000)
  return options
}

export async function registerPasskey({ id }, response) {
  const expectedChallenge = takeChallenge(id, 'register')
  let result
  try {
    result = await verifyRegistrationResponse({ response, expectedChallenge, expectedOrigin: origins, expectedRPID: rpId })
  } catch {
    throw new RequestError(400, 'Passkey không hợp lệ')
  }
  if (!result.verified) throw new RequestError(400, 'Passkey không hợp lệ')
  const { credential } = result.registrationInfo
  store.update((state) => {
    const wallet = state.wallets[id] ??= {}
    if (wallet.passkey) throw new RequestError(409, 'Ví đã có passkey')
    wallet.ready = true
    wallet.passkey = { ...credential, publicKey: Buffer.from(credential.publicKey).toString('base64url') }
  })
  return grant(id)
}

export async function authenticationOptions({ id }) {
  const passkey = store.data.wallets[id]?.passkey
  if (!passkey) throw new RequestError(400, 'Ví chưa đăng ký passkey')
  const options = await generateAuthenticationOptions({
    rpID: rpId, allowCredentials: [{ id: passkey.id, transports: passkey.transports }],
    userVerification: 'required', timeout: 60_000,
  })
  setExpiring(challenges, `${id}:login`, { challenge: options.challenge }, 5 * 60_000)
  return options
}

export async function authenticatePasskey({ id }, response) {
  const expectedChallenge = takeChallenge(id, 'login')
  const passkey = store.data.wallets[id]?.passkey
  if (!passkey) throw new RequestError(400, 'Ví chưa đăng ký passkey')
  let result
  try {
    result = await verifyAuthenticationResponse({
      response, expectedChallenge, expectedOrigin: origins, expectedRPID: rpId,
      credential: { ...passkey, publicKey: Buffer.from(passkey.publicKey, 'base64url') },
    })
  } catch {
    throw new RequestError(401, 'Không mở được ví bằng passkey này')
  }
  if (!result.verified) throw new RequestError(401, 'Không mở được ví bằng passkey này')
  store.update((state) => {
    const current = state.wallets[id].passkey
    if (current.id !== passkey.id || current.counter !== passkey.counter) {
      throw new RequestError(409, 'Passkey đã thay đổi; hãy thử lại')
    }
    current.counter = result.authenticationInfo.newCounter
  })
  return grant(id)
}

export function skipPasskey({ id }) {
  return store.update((state) => {
    const wallet = state.wallets[id] ??= {}
    if (wallet.passkey) throw new RequestError(409, 'Ví đã có passkey')
    wallet.ready = true
    return { saved: true }
  })
}
