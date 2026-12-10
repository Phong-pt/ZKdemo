import { randomBytes } from 'node:crypto'
import { attributes, createPresentation, dateAttributes, Nonce, presentationRequest, verifyPresentation } from './anoncreds.js'
import { RequestError, isLocked } from './auth.js'
import { birthDateCutoff, todayNumber } from './identity-dates.js'
import { presentIdentityVc, verifyIdentityVp } from './identity-vc.js'
import { resolvePublicObjects } from './registry.js'
import { credentialRevoked, indexRevoked } from './revocation.js'
import { store } from './store.js'
import { pushEvent } from './timeline.js'

const now = () => Date.now() / 1000
const liveResults = new Map()

function view(session, account, live = false) {
  const { owner_id, nonce, credential_definition_id, predicates, ...summary } = session
  summary.thread_id = session.id
  summary.events ??= []
  if (summary.status === 'pending' && summary.expires_at <= now()) summary.status = 'expired'
  const liveResult = liveResults.get(session.id)
  if (live && liveResult?.expires > now() && (owner_id === account.id || liveResult.holderId === account.id)) {
    summary.result = liveResult.result
  }
  return summary
}

function lookup(id) {
  if (typeof id !== 'string' || !Object.hasOwn(store.data.presentations, id)) {
    throw new RequestError(404, 'Không tìm thấy phiên xác minh')
  }
  return store.data.presentations[id]
}

function pending(id) {
  const session = lookup(id)
  if (session.status !== 'pending' || session.expires_at <= now()) {
    throw new RequestError(409, 'Phiên đã kết thúc hoặc hết hạn')
  }
  return session
}

function requireVerifier(account) {
  if (!account.org) throw new RequestError(403, 'Tài khoản không thuộc hust corp đã đăng ký với Hust')
}

function uniqueStrings(value, limit) {
  return Array.isArray(value) && value.length <= limit && value.every((item) => typeof item === 'string') &&
    new Set(value).size === value.length
}

export function list(account) {
  requireVerifier(account)
  return Object.values(store.data.presentations).filter((session) => session.owner_id === account.id)
    .reverse().map((session) => view(session, account))
}

export async function create(account, body) {
  requireVerifier(account)
  const { name, purpose = '', revealed_attrs = [], conditions = [], minimum_age, format = 'anoncreds' } = body
  if (typeof name !== 'string' || !name.trim() || name.length > 200 ||
      typeof purpose !== 'string' || purpose.length > 1000 || !uniqueStrings(revealed_attrs, 8) ||
      !uniqueStrings(conditions, 10)) {
    throw new RequestError(400, 'Thông tin yêu cầu xác minh không hợp lệ')
  }
  if (!['anoncreds', 'w3c-vc'].includes(format)) throw new RequestError(400, 'Định dạng bằng chứng không được hỗ trợ')
  if (format === 'w3c-vc' && (revealed_attrs.length !== 1 || revealed_attrs[0] !== 'name' ||
      conditions.length !== 1 || conditions[0] !== 'credValid')) {
    throw new RequestError(400, 'Yêu cầu W3C chỉ hỗ trợ thẻ họ tên và xác minh chữ ký')
  }
  if (conditions.some((condition) => !['credValid', 'notRevoked'].includes(condition) && !Object.hasOwn(dateAttributes, condition))) {
    throw new RequestError(400, 'Điều kiện chứng minh không được hỗ trợ')
  }
  const needsAge = conditions.includes('age')
  if (needsAge ? !Number.isInteger(minimum_age) || minimum_age < 13 || minimum_age > 99 : minimum_age !== undefined) {
    throw new RequestError(400, 'Tuổi tối thiểu phải từ 13 đến 99')
  }
  // Cả hai định dạng đều dựa vào registry: AnonCreds đọc object công khai, W3C đọc trạng thái thu hồi.
  const publicObjects = await resolvePublicObjects()
  if (conditions.includes('notRevoked') && !publicObjects.revocation) {
    throw new RequestError(409, 'Credential definition hiện tại chưa hỗ trợ thu hồi')
  }
  if (revealed_attrs.some((claim) => !attributes.includes(claim) || !publicObjects.schema.attrNames.includes(claim))) {
    throw new RequestError(400, 'Yêu cầu có thuộc tính ngoài schema')
  }
  if (needsAge && revealed_attrs.includes('dob')) {
    throw new RequestError(400, 'Bỏ chia sẻ ngày sinh để yêu cầu bằng chứng tuổi')
  }
  const today = todayNumber()
  const predicates = {}
  if (needsAge) predicates.age = { name: dateAttributes.age, p_type: '<=', p_value: birthDateCutoff(minimum_age, today) }
  if (conditions.includes('unexpired')) {
    predicates.unexpired = { name: dateAttributes.unexpired, p_type: '>=', p_value: today }
  }
  if (Object.values(predicates).some(({ name }) => !publicObjects.schema.attrNames.includes(name))) {
    throw new RequestError(409, 'Schema hiện tại chưa hỗ trợ điều kiện này; cần credential schema 2.0')
  }
  const start = now()
  const session = {
    id: randomBytes(24).toString('base64url'), owner_id: account.id, org_name: account.org,
    name, purpose, format, revealed_attrs, conditions, minimum_age, predicates,
    nonce: Nonce.generate(), credential_definition_id: format === 'anoncreds' ? publicObjects.credDefId : undefined,
    status: 'pending', created_at: start, expires_at: start + 300, disclosed_attrs: [], result: null,
    registry_evidence: null,
  }
  pushEvent(session, 'created', { format, conditions, registry_block: publicObjects.evidence.read_at_block })
  return store.update((state) => {
    state.presentations[session.id] = session
    return view(session, account)
  })
}

export const get = (account, { id }) => view(lookup(id), account, true)

export function decline(account, { id }) {
  pending(id)
  return store.update((state) => {
    const session = state.presentations[id]
    session.status = 'declined'
    pushEvent(session, 'declined')
    delete session.nonce
    return view(session, account)
  })
}

/** Holder mở yêu cầu từ QR (hai thiết bị) hoặc deep link (cùng thiết bị). Ghi một lần cho mỗi phiên. */
export function open(account, { id, channel }) {
  const session = lookup(id)
  if (!['qr', 'deeplink'].includes(channel)) throw new RequestError(400, 'Kênh mở yêu cầu không hợp lệ')
  if (session.status === 'pending' && session.expires_at > now() && !session.events?.some(({ type }) => type === 'opened')) {
    store.update((state) => { pushEvent(state.presentations[id], 'opened', { channel }) })
  }
  return get(account, { id })
}

export async function approve(account, { id, revealed_attrs: selected }, unlockToken) {
  const requested = pending(id)
  if (!uniqueStrings(selected, 8)) throw new RequestError(400, 'Thuộc tính cần chia sẻ không hợp lệ')
  const publicObjects = await resolvePublicObjects()
  const session = pending(id)
  if (isLocked(account.id, unlockToken)) throw new RequestError(403, 'Ví đang khóa; cần xác thực passkey')
  const wallet = store.data.wallets[account.id]
  if (!wallet?.credential) throw new RequestError(400, 'Ví này chưa có thẻ định danh')
  const revoked = () => credentialRevoked(store.data.issuer, wallet) ||
    indexRevoked(publicObjects.revocation?.status, wallet.revocationIndex)
  if (revoked()) throw new RequestError(422, 'Credential đã bị thu hồi')
  if (selected.some((key) => !session.revealed_attrs.includes(key))) {
    throw new RequestError(400, 'Không được chia sẻ thuộc tính ngoài yêu cầu')
  }
  let result
  if (requested.format !== 'w3c-vc') {
    if (session.credential_definition_id && session.credential_definition_id !== publicObjects.credDefId) {
      throw new RequestError(409, 'Credential definition đã thay đổi; hãy tạo yêu cầu mới')
    }
    const revocation = session.conditions.includes('notRevoked') ? publicObjects.revocation : undefined
    const request = presentationRequest(publicObjects.credDefId, session.nonce, selected, session.predicates, revocation?.status.timestamp)
    let proof
    try {
      proof = createPresentation(publicObjects, wallet, request, selected, revocation)
    } catch {
      throw new RequestError(422, 'Credential không đáp ứng các điều kiện chứng minh của yêu cầu')
    }
    result = verifyPresentation(publicObjects, request, proof, selected, revocation)
  } else {
    if (selected.length !== 1) throw new RequestError(400, 'Cần đồng ý chia sẻ họ tên để trình credential W3C')
    const presentation = await presentIdentityVc(account.id, session.nonce)
    result = await verifyIdentityVp(presentation, session.nonce)
    pending(id)
    if (revoked()) throw new RequestError(422, 'Credential đã bị thu hồi')
    if (isLocked(account.id, unlockToken)) throw new RequestError(403, 'Ví đang khóa; cần xác thực passkey')
  }
  store.update((state) => {
    const stored = state.presentations[id]
    stored.status = result.verified ? 'verified' : 'rejected'
    stored.disclosed_attrs = Object.keys(result.revealed)
    stored.result = { verified: result.verified, revealed: {} }
    stored.registry_evidence = publicObjects.evidence
    pushEvent(stored, 'consent', { attributes: selected })
    pushEvent(stored, 'registry_read', {
      source: publicObjects.evidence.source, block: publicObjects.evidence.read_at_block,
      status_list_timestamp: publicObjects.evidence.status_list?.timestamp ?? null,
    })
    pushEvent(stored, result.verified ? 'verified' : 'rejected')
    delete stored.nonce
  })
  liveResults.set(id, { result, holderId: account.id, expires: now() + 3600 })
  setTimeout(() => liveResults.delete(id), 3600_000).unref()
  return get(account, { id })
}
