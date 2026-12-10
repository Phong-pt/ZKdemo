import assert from 'node:assert/strict'
import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import test from 'node:test'
import { Contract, ContractFactory, JsonRpcProvider, Wallet } from 'ethers'
import fixtures from '../backend/demo-identities.json' with { type: 'json' }
import { loadArtifact } from '../backend/contract.js'
import { birthDateCutoff, dateNumber, todayNumber } from '../backend/identity-dates.js'
import { connect, startServer, waitFor } from './helpers.js'

// Các test này cần một mạng Besu thật: `docker compose up -d --wait besu`. `npm run test:chain` đặt
// CHAIN_TEST_REQUIRED=1 để thiếu mạng là lỗi thay vì bỏ qua.
const rpcUrl = process.env.CHAIN_TEST_RPC_URL || 'http://127.0.0.1:8545'
const chainId = Number(process.env.CHAIN_TEST_ID || 20260604)
const required = process.env.CHAIN_TEST_REQUIRED === '1'
const provider = new JsonRpcProvider(rpcUrl, chainId, { staticNetwork: true })

let reachable = false
try {
  reachable = Number((await provider.getNetwork()).chainId) === chainId
} catch { /* mạng không chạy */ }
if (!reachable && required) throw new Error(`Không kết nối được Besu tại ${rpcUrl} với chain ID ${chainId}`)
const chainTest = (name, options, fn) => test(name, { skip: reachable ? false : `Không có Besu tại ${rpcUrl}`, ...options }, fn)

const chainEnv = { CHAIN_RPC_URL: rpcUrl, CHAIN_ID: String(chainId), CHAIN_NAME: 'Hust Identify Besu QBFT', PUBLIC_URL: 'http://localhost:8000' }
const holder = { token: 'demo:holder@holder.test' }
const verifier = { token: 'demo:verifier' }
const operator = { issuerToken: 'test-issuer' }
const today = todayNumber()
const identity = fixtures.find(({ dob, expiry }) => dateNumber(dob) <= birthDateCutoff(18, today) && dateNumber(expiry) >= today)

async function ready(base) {
  return waitFor(async () => {
    const response = await fetch(`${base}/readyz`)
    return response.ok ? response.json() : false
  }, { timeout: 120_000 })
}

async function issueCredential(rpc, person = identity) {
  const issue = await rpc('wallet.submitIssuance', person, holder)
  await rpc('issuer.approve', { id: issue.id }, operator)
  await rpc('wallet.completeIssuance', { id: issue.id }, holder)
  return issue.id
}

async function registryOf(rpc) {
  const info = await rpc('registry.info', {}, {})
  const { abi } = await loadArtifact()
  return { info, contract: new Contract(info.registry_address, abi, provider) }
}

chainTest('registry on Besu: publish, resolve, prove, revoke and read back independently', { timeout: 240_000 }, async (t) => {
  assert.ok(identity, 'Cần một hồ sơ mẫu đủ tuổi và chưa hết hạn')
  const { base, dataDir } = await startServer(t, { env: chainEnv })
  const rpc = await connect(t, base)
  await ready(base)

  const info = await rpc('registry.info', {}, {})
  assert.equal(info.mode, 'chain')
  assert.equal(info.network.chain_id, chainId)
  assert.equal(info.network.rpc_reachable, true)
  assert.match(info.registry_address, /^0x[0-9a-fA-F]{40}$/)
  assert.match(info.issuer_id, /^did:ethr:0x[0-9a-f]+:0x[0-9a-fA-F]{40}$/)

  const schema = await rpc('registry.schema', {}, {})
  assert.equal(schema.source, 'chain')
  const { evidence } = schema
  assert.equal(evidence.source, 'chain')
  assert.equal(evidence.issuer_binding, 'verified')
  assert.equal(evidence.registry_address, info.registry_address)
  for (const key of ['schema', 'credential_definition', 'revocation_registry', 'status_list']) {
    assert.match(evidence[key].tx, /^0x[0-9a-f]{64}$/, `${key} thiếu mã giao dịch`)
    assert.ok(evidence[key].block > 0, `${key} thiếu block`)
    assert.match(evidence[key].hash, /^0x[0-9a-f]{64}$/)
  }

  // Đọc độc lập bằng ethers, không đi qua mã backend: nội dung và băm phải khớp bằng chứng.
  const { contract } = await registryOf(rpc)
  const onchainSchema = await contract.getSchema(evidence.schema.id)
  const onchainDefinition = await contract.getCredentialDefinition(evidence.credential_definition.id)
  const onchainRevocation = await contract.getRevocationRegistryDefinition(evidence.revocation_registry.id)
  assert.equal(onchainSchema.documentHash, evidence.schema.hash)
  assert.equal(onchainDefinition.documentHash, evidence.credential_definition.hash)
  assert.equal(onchainRevocation.documentHash, evidence.revocation_registry.hash)
  assert.equal(onchainSchema.publisher, evidence.publisher)

  // Chỉ dữ liệu công khai được lên chain.
  const state = JSON.parse(await readFile(join(dataDir, 'state.json'), 'utf8'))
  const documents = [onchainSchema.document, onchainDefinition.document, onchainRevocation.document,
    (await contract.latestStatusList(evidence.revocation_registry.id)).document].join('\n')
  for (const secret of [state.issuer.privateDefinition, state.issuer.revocation.privateDefinition, state.issuer.keyProof]) {
    assert.ok(!documents.includes(JSON.stringify(secret).slice(0, 80)), 'Khóa riêng không được xuất hiện trên chain')
  }
  for (const value of Object.values(identity)) assert.ok(!documents.includes(value), `Giá trị cá nhân ${value} xuất hiện trên chain`)
  assert.ok(!documents.includes('privateDefinition'))
  assert.ok(JSON.parse(onchainRevocation.document).value.tailsLocation.startsWith('http://localhost:8000/tails/'))

  // Tails phục vụ qua HTTP và băm khớp tailsHash công bố.
  const tailsHash = JSON.parse(onchainRevocation.document).value.tailsHash
  const tails = await fetch(`${base}/tails/${tailsHash}`)
  assert.equal(tails.status, 200)
  assert.ok((await tails.arrayBuffer()).byteLength > 0)
  assert.equal((await fetch(`${base}/tails/not-a-hash`)).status, 404)

  // Cấp, trình chứng minh, và phiên mang bằng chứng cùng timeline.
  const issuanceId = await issueCredential(rpc)
  const issued = await rpc('wallet.getIssuance', { id: issuanceId }, holder)
  assert.deepEqual(issued.events.map(({ type }) => type), ['offer', 'request', 'signed', 'credential_stored'])
  const session = await rpc('presentation.create', {
    name: 'Chain age check', conditions: ['age', 'unexpired', 'notRevoked'], minimum_age: 18,
  }, verifier)
  assert.equal(session.thread_id, session.id)
  assert.equal(session.events[0].type, 'created')
  await rpc('presentation.open', { id: session.id, channel: 'deeplink' }, holder)
  const proof = await rpc('presentation.approve', { id: session.id, revealed_attrs: [] }, holder)
  assert.deepEqual(proof.result, { verified: true, revealed: {} })
  assert.equal(proof.registry_evidence.source, 'chain')
  assert.equal(proof.registry_evidence.status_list.sync, 'in-sync')
  assert.ok(proof.registry_evidence.read_at_block >= evidence.status_list.block)
  assert.deepEqual(proof.events.map(({ type }) => type), ['created', 'opened', 'consent', 'registry_read', 'verified'])
  assert.equal(proof.events[1].channel, 'deeplink')

  // Thu hồi công bố một status list mới lên chain trước khi state cục bộ đổi.
  const before = await contract.statusListCount(evidence.revocation_registry.id)
  await rpc('issuer.revoke', { id: issuanceId }, operator)
  const after = await contract.statusListCount(evidence.revocation_registry.id)
  assert.equal(after, before + 1n)
  const latest = await contract.latestStatusList(evidence.revocation_registry.id)
  assert.ok(JSON.parse(latest.document).revocationList.some((flag) => flag !== 0))
  const older = await contract.statusListAt(evidence.revocation_registry.id, evidence.status_list.timestamp)
  assert.equal(older.timestamp, BigInt(evidence.status_list.timestamp), 'Lịch sử status list phải giữ nguyên bản cũ')
  const events = await rpc('registry.events', { limit: 5 }, {})
  assert.equal(events[0].event, 'StatusListPublished')
  const revokedTx = await rpc('registry.tx', { hash: events[0].tx }, {})
  assert.equal(revokedTx.method, 'publishStatusList')
  assert.equal(revokedTx.status, 'confirmed')
  await assert.rejects(rpc('registry.tx', { hash: `0x${'1'.repeat(64)}` }, {}), { status: 404 })

  const revoked = await rpc('presentation.create', { name: 'After revoke', conditions: ['notRevoked'] }, verifier)
  await assert.rejects(rpc('presentation.approve', { id: revoked.id, revealed_attrs: [] }, holder), { status: 422 })
  const queue = await rpc('issuer.list', {}, operator)
  const item = queue.find(({ id }) => id === issuanceId)
  assert.ok(item.revoked_at)
  assert.equal(item.events.at(-1).type, 'revoked')
  assert.equal(item.events.at(-1).tx, events[0].tx)
})

chainTest('restart keeps the same registry and does not publish again', { timeout: 240_000 }, async (t) => {
  const first = await startServer(t, { env: chainEnv })
  const dir = first.dataDir
  const rpc = await connect(t, first.base)
  await ready(first.base)
  const { info, contract } = await registryOf(rpc)
  const count = await contract.schemaCount()
  await first.stop()

  const second = await startServer(t, { env: chainEnv, dir })
  const again = await connect(t, second.base)
  await ready(second.base)
  assert.equal((await again('registry.info', {}, {})).registry_address, info.registry_address)
  assert.equal(await contract.schemaCount(), count)
  await rm(dir, { recursive: true, force: true })
})

chainTest('a registry without this issuer’s objects is rejected', { timeout: 240_000 }, async (t) => {
  const deployer = Wallet.createRandom().connect(provider)
  const { abi, bytecode } = await loadArtifact()
  const empty = await (await new ContractFactory(abi, bytecode, deployer).deploy({ type: 0, gasPrice: 0n })).waitForDeployment()
  const { base } = await startServer(t, { env: { ...chainEnv, CREDENTIAL_REGISTRY_ADDRESS: await empty.getAddress() } })
  const rpc = await connect(t, base)

  // Issuer này không được cấp quyền publisher trên registry của người khác, nên không thể tự công bố.
  await waitFor(async () => /publisher/.test((await (await fetch(`${base}/readyz`)).json()).reason ?? ''))
  assert.equal((await fetch(`${base}/readyz`)).status, 503)
  await assert.rejects(rpc('registry.schema', {}, {}), { status: 503, message: /chưa được công bố/ })
  await assert.rejects(rpc('presentation.create', { name: 'x', conditions: ['credValid'] }, verifier), { status: 503 })
  assert.equal(await (await fetch(`${base}/healthz`)).text(), 'ok')
})

chainTest('an address that is not the Hust Identify registry is rejected', { timeout: 120_000 }, async (t) => {
  const { base } = await startServer(t, { env: { ...chainEnv, CREDENTIAL_REGISTRY_ADDRESS: Wallet.createRandom().address } })
  const rpc = await connect(t, base)
  await waitFor(async () => (await fetch(`${base}/readyz`)).status === 503)
  await assert.rejects(rpc('registry.schema', {}, {}), { status: 503, message: /Không có contract/ })
})

chainTest('registry content that differs from the issuer keys is rejected', { timeout: 240_000 }, async (t) => {
  const first = await startServer(t, { env: chainEnv })
  const dir = first.dataDir
  await ready(first.base)
  await first.stop()

  const file = join(dir, 'state.json')
  const state = JSON.parse(await readFile(file, 'utf8'))
  state.issuer.schema.version = '9.9'
  await writeFile(file, JSON.stringify(state))

  const second = await startServer(t, { env: chainEnv, dir })
  const rpc = await connect(t, second.base)
  await waitFor(async () => (await fetch(`${second.base}/readyz`)).status === 503)
  await assert.rejects(rpc('registry.schema', {}, {}), { status: 503, message: /không khớp/ })
  await assert.rejects(rpc('presentation.create', { name: 'x', conditions: ['credValid'] }, verifier), { status: 503 })
  await rm(dir, { recursive: true, force: true })
})

chainTest('an unreachable chain and a wrong chain ID fail closed', { timeout: 120_000 }, async (t) => {
  const down = await startServer(t, { env: { ...chainEnv, CHAIN_RPC_URL: 'http://127.0.0.1:1' } })
  const downRpc = await connect(t, down.base)
  assert.equal((await fetch(`${down.base}/readyz`)).status, 503)
  await assert.rejects(downRpc('registry.schema', {}, {}), { status: 503 })
  assert.equal(await (await fetch(`${down.base}/healthz`)).text(), 'ok')

  const wrong = await startServer(t, { env: { ...chainEnv, CHAIN_ID: '999' } })
  const wrongRpc = await connect(t, wrong.base)
  await waitFor(async () => (await fetch(`${wrong.base}/readyz`)).status === 503)
  await assert.rejects(wrongRpc('registry.schema', {}, {}), { status: 503, message: /chain ID/ })
})
