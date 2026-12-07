import { randomBytes, randomInt } from 'node:crypto'
import identities from './demo-identities.json' with { type: 'json' }
import { attributes, createOffer, issueCredential, LinkSecret, processCredential, requestCredential, schemaName } from './anoncreds.js'
import { RequestError } from './auth.js'
import { publishRevocation } from './registry.js'
import { revokeIndex } from './revocation.js'
import { store } from './store.js'
import { pushEvent } from './timeline.js'

const now = () => Date.now() / 1000
const byCccd = new Map(identities.map((identity) => [identity.cccd, identity]))
const activeStatuses = new Set(['pending', 'signed'])

function statusOf(item) {
  return item.status === 'pending' && item.expires_at <= now() ? 'expired' : item.status
}

function lookup(id, walletId) {
  const item = store.data.issuance[id]
  if (!Object.hasOwn(store.data.issuance, id)) throw new RequestError(404, 'Không tìm thấy yêu cầu cấp')
  if (walletId && item.wallet_id !== walletId) throw new RequestError(403, 'Yêu cầu không thuộc ví này')
  return item
}

/** Yêu cầu đã được ký cho số CCCD này, kể cả khi thẻ sau đó bị thu hồi. */
function holderOf(cccd) {
  if (!Object.hasOwn(store.data.issued, cccd)) return null
  return store.data.issuance[store.data.issued[cccd]] ?? null
}

/**
 * Một số CCCD gắn với ví đầu tiên được cấp. Ví đó xin cấp lại được sau khi thẻ bị thu hồi,
 * ví khác thì không.
 */
function database(attrs, walletId) {
  const record = byCccd.get(attrs.cccd)
  const fields = attributes.map((name) => ({
    name, submitted: attrs[name], stored: record?.[name] ?? null, matches: record?.[name] === attrs[name],
  }))
  const previous = holderOf(attrs.cccd)
  const otherWallet = Boolean(previous && previous.wallet_id !== walletId)
  return {
    found: !!record, matches: fields.every((field) => field.matches), fields,
    already_issued: Boolean(previous && (otherWallet || !previous.revoked_at)),
    other_wallet: otherWallet,
    previously_revoked: Boolean(previous?.revoked_at && !otherWallet),
  }
}

function view(item, operator = false) {
  const { id, created_at, expires_at, reason } = item
  const status = statusOf(item)
  const summary = {
    id, thread_id: id, status, created_at, expires_at, reason, identity: status === 'issued' ? item.attributes : null,
    events: item.events ?? [],
  }
  if (!operator) return summary
  return {
    ...summary, email: item.email, wallet_id: item.wallet_id, attributes: item.attributes,
    database: database(item.attributes, item.wallet_id), checks: item.checks,
    revocable: Number.isInteger(item.revocationIndex), revoked_at: item.revoked_at ?? null,
  }
}

function checksFor(item) {
  const match = database(item.attributes, item.wallet_id)
  return {
    database: match.matches, not_issued: !match.already_issued,
    nonce: statusOf(item) === 'pending' && Boolean(item.offer?.nonce && item.request?.nonce) &&
      item.offer.cred_def_id === item.request.cred_def_id,
    checked_at: now(),
  }
}

function closeRequest(item, status, reason) {
  Object.assign(item, { status, reason })
  delete item.offer
  delete item.request
  delete item.metadata
  delete item.signedCredential
}

export function ekycLookup({ cccd }) {
  const record = byCccd.get(cccd)
  if (!record) throw new RequestError(404, 'Không tìm thấy hồ sơ căn cước cho số này')
  return { origin: record.origin, expiry: record.expiry }
}

export function demoRecord({ id }) {
  const own = store.data.wallets[id]?.identity?.cccd
  if (own && byCccd.has(own)) return byCccd.get(own)
  const available = identities.filter(({ cccd }) => !Object.hasOwn(store.data.issued, cccd))
  if (!available.length) throw new RequestError(409, 'Mọi hồ sơ căn cước mẫu đều đã được cấp credential')
  return available[randomInt(available.length)]
}

export function current({ id }) {
  const item = Object.values(store.data.issuance).findLast((item) => item.wallet_id === id && activeStatuses.has(statusOf(item)))
  return item ? { ...view(item), attributes: item.attributes } : null
}

export function submit({ id, email }, body) {
  if (body.document_type !== undefined && body.document_type !== schemaName) {
    throw new RequestError(400, 'Chỉ hỗ trợ schema nationalIdentity')
  }
  if (!attributes.every((name) => typeof body[name] === 'string' && body[name].trim() && body[name].length <= 500)) {
    throw new RequestError(400, 'Cần đầy đủ thông tin của schema CCCD nationalIdentity')
  }
  const attrs = Object.fromEntries(attributes.map((name) => [name, body[name]]))
  const own = store.data.wallets[id]?.identity?.cccd
  if (own && attrs.cccd !== own) {
    throw new RequestError(409, `Ví này đã gắn với căn cước số ${own}. Chỉ xin cấp lại được cho đúng giấy tờ đó.`)
  }
  if (holderOf(attrs.cccd) && holderOf(attrs.cccd).wallet_id !== id) {
    throw new RequestError(409, 'Số định danh này đã được cấp cho một ví khác')
  }
  const previous = Object.values(store.data.issuance).findLast((item) => item.wallet_id === id &&
    (activeStatuses.has(statusOf(item)) || (item.status === 'issued' && !item.revoked_at)))
  if (previous) {
    if (attributes.some((name) => previous.attributes[name] !== attrs[name])) {
      throw new RequestError(409, 'Ví đã có yêu cầu hoặc credential cho danh tính khác')
    }
    return view(previous)
  }
  return store.update((state) => {
    for (const item of Object.values(state.issuance)) {
      if (item.status === 'pending' && statusOf(item) === 'expired') closeRequest(item, 'expired', null)
    }
    const wallet = state.wallets[id] ??= {}
    wallet.linkSecret ??= LinkSecret.create()
    const offer = createOffer(state.issuer)
    const entry = {
      id: randomBytes(18).toString('base64url'), status: 'pending', wallet_id: id, email, attributes: attrs,
      offer, ...requestCredential(state.issuer, offer, wallet.linkSecret),
      created_at: now(), expires_at: now() + 15 * 60, checks: null, reason: null,
    }
    pushEvent(entry, 'offer', { cred_def_id: state.issuer.credDefId })
    pushEvent(entry, 'request', {})
    state.issuance[entry.id] = entry
    return view(entry)
  })
}

export const get = (account, { id }) => view(lookup(id, account.id))
export const queue = () => Object.values(store.data.issuance).reverse().map((item) => view(item, true))

function pending(id, walletId) {
  const item = lookup(id, walletId)
  if (statusOf(item) !== 'pending') throw new RequestError(409, 'Yêu cầu đã kết thúc hoặc hết hạn')
  return item
}

function rejectPending(id, reason, walletId) {
  pending(id, walletId)
  return store.update((state) => {
    const item = state.issuance[id]
    closeRequest(item, 'rejected', reason)
    pushEvent(item, walletId ? 'cancelled' : 'rejected')
    return view(item, !walletId)
  })
}

export const cancel = (account, { id }) => rejectPending(id, 'Người dùng hủy yêu cầu để sửa hồ sơ', account.id)
export const reject = ({ id, reason }) => rejectPending(id, typeof reason === 'string' && reason.trim() ? reason.slice(0, 500) : 'Issuer từ chối hồ sơ')

export function inspect({ id }) {
  const checks = checksFor(pending(id))
  return store.update((state) => {
    const item = state.issuance[id]
    item.checks = checks
    pushEvent(item, 'inspected', { database: checks.database, not_issued: checks.not_issued, nonce: checks.nonce })
    return view(item, true)
  })
}

export function approve({ id }) {
  const checks = checksFor(pending(id))
  if (!checks.database || !checks.not_issued || !checks.nonce) {
    throw new RequestError(409, 'Không thể ký: hồ sơ, trạng thái cấp hoặc phiên yêu cầu không hợp lệ')
  }
  store.update((state) => {
    const item = state.issuance[id]
    const registry = state.issuer.revocation
    if (registry) {
      if (registry.nextIndex >= registry.status.revocationList.length) {
        throw new RequestError(409, 'Registry thu hồi đã hết chỗ cấp credential')
      }
      item.revocationIndex = registry.nextIndex++
    }
    try {
      item.signedCredential = issueCredential(state.issuer, item)
    } catch {
      throw new RequestError(409, 'SDK AnonCreds từ chối yêu cầu ký')
    }
    state.issued[item.attributes.cccd] = id
    item.checks = { ...checks, proof: true }
    item.status = 'signed'
    pushEvent(item, 'signed', { cred_def_id: state.issuer.credDefId })
    delete item.request
    delete item.offer
  })
  return view(lookup(id), true)
}

export function complete(account, { id }) {
  const item = lookup(id, account.id)
  if (item.status === 'issued') return view(item)
  if (item.status !== 'signed') throw new RequestError(409, 'Issuer chưa ký yêu cầu này')
  return store.update((state) => {
    const wallet = state.wallets[account.id]
    const entry = state.issuance[id]
    wallet.credential = processCredential(state.issuer, entry, wallet.linkSecret)
    wallet.identity = entry.attributes
    wallet.revocationIndex = entry.revocationIndex
    delete wallet.w3c
    closeRequest(entry, 'issued', null)
    pushEvent(entry, 'credential_stored')
    return view(entry)
  })
}

export function revoke({ id }) {
  const item = lookup(id)
  if (item.status !== 'issued' || !Number.isInteger(item.revocationIndex)) {
    throw new RequestError(409, 'Credential này chưa được cấp hoặc không hỗ trợ thu hồi')
  }
  if (item.revoked_at) return view(item, true)
  // Status list mới được công bố lên registry trước, state cục bộ chỉ đổi sau khi registry đã nhận.
  return publishRevocation(
    (issuer) => (store.data.issuance[id].revoked_at ? null : revokeIndex(issuer, item.revocationIndex)),
    (status, transaction) => store.update((state) => {
      const entry = state.issuance[id]
      if (status) {
        state.issuer.revocation.status = status
        entry.revoked_at = now()
        pushEvent(entry, 'revoked', { status_list_timestamp: status.timestamp, ...transaction })
      }
      return view(entry, true)
    }),
  )
}
