import { Contract, ContractFactory, Interface, keccak256, toUtf8Bytes, ZeroAddress } from 'ethers'
import { attributes, dateAttributes, schemaName } from './anoncreds.js'
import { RequestError } from './auth.js'
import { chainConfig, exclusive, feeOverrides, networkHealth, provider, signer } from './chain.js'
import { loadArtifact } from './contract.js'
import { store } from './store.js'

const MAX_LISTED = 100
const WAIT_MS = 60_000
const hash = (json) => keccak256(toUtf8Bytes(json))
const unavailable = (message) => new RequestError(503, message)

let publishing
let bootstrapError
let ready = false
const verifiedCode = new Set()
const txCache = new Map()
const blockCache = new Map()
let statusCache

const networkLabel = () => `${chainConfig.name} (chain ${chainConfig.chainId})`
export const registryAddress = () => chainConfig.registryAddress || store.data.publication.address || ''

/* ---------------------------------------------------------------- liên kết issuer ↔ địa chỉ */

const ethrIssuer = /^did:ethr:0x([0-9a-f]+):(0x[0-9a-fA-F]{40})$/

/** Đối chiếu issuerId với địa chỉ đã ghi object. 'unbound' dành cho dữ liệu cũ dùng ID không gắn khóa. */
function issuerBinding(issuerId, publisher) {
  const match = ethrIssuer.exec(issuerId)
  if (!match) return 'unbound'
  if (parseInt(match[1], 16) !== chainConfig.chainId || match[2].toLowerCase() !== publisher.toLowerCase()) {
    throw unavailable('Hust ID của object không khớp địa chỉ đã công bố lên registry')
  }
  return 'verified'
}

/* ---------------------------------------------------------------- kết nối và contract */

function mapFailure(error) {
  if (error instanceof RequestError) return error
  console.error('Registry call failed:', error?.shortMessage || error?.message)
  return unavailable(`Không đọc được registry trên ${networkLabel()}. Kiểm tra RPC và contract.`)
}

/** Chain phải đúng mạng đã cấu hình và đúng genesis đã ghi nhận ở lần công bố trước. */
async function assertNetwork() {
  const health = await networkHealth()
  if (!health.reachable) throw unavailable(`Không kết nối được mạng ${networkLabel()}`)
  if (health.error) throw unavailable(health.error)
  const known = store.data.publication.network
  if (known?.genesisHash && health.genesisHash && known.genesisHash !== health.genesisHash) {
    throw unavailable(`Mạng ${networkLabel()} đã được tạo lại: genesis không khớp lần công bố trước`)
  }
  return health
}

async function contractAt(address, runner = provider) {
  const artifact = await loadArtifact()
  if (!verifiedCode.has(address)) {
    const code = await provider.getCode(address)
    if (code === '0x') throw unavailable(`Không có contract nào tại ${address} trên ${networkLabel()}`)
    if (keccak256(code) !== keccak256(artifact.deployedBytecode)) {
      throw unavailable(`Contract tại ${address} không phải CredentialRegistry của Hust Identify`)
    }
    verifiedCode.add(address)
  }
  return new Contract(address, artifact.abi, runner)
}

/* ---------------------------------------------------------------- đọc từ chain */

const present = (entry) => entry.publisher !== ZeroAddress

function checkedDocument(entry, label) {
  const { document, documentHash } = entry
  if (hash(document) !== documentHash) throw unavailable(`${label} trên registry có băm không khớp nội dung`)
  return JSON.parse(document)
}

async function transactionOf(contract, event, id, block) {
  const key = `${contract.target}:${event}:${id}:${block}`
  if (txCache.has(key)) return txCache.get(key)
  const logs = await contract.queryFilter(contract.filters[event](), block, block)
  const value = logs.filter((log) => log.args[0] === id).at(-1)?.transactionHash ?? null
  if (value) txCache.set(key, value)
  return value
}

async function readFromChain(issuer) {
  const health = await assertNetwork()
  const address = registryAddress()
  if (!address) throw unavailable(`Registry chưa được triển khai trên ${networkLabel()}`)
  const contract = await contractAt(address)
  const at = { blockTag: health.blockNumber }
  const revocation = issuer.revocation
  const [schema, definition, revocationDefinition, statusList] = await Promise.all([
    contract.getSchema(issuer.schemaId, at),
    contract.getCredentialDefinition(issuer.credDefId, at),
    revocation ? contract.getRevocationRegistryDefinition(revocation.id, at) : null,
    revocation ? contract.latestStatusList(revocation.id, at) : null,
  ])
  if (!present(schema)) throw unavailable('Schema chưa được công bố trên registry')
  if (!present(definition)) throw unavailable('Credential definition chưa được công bố trên registry')
  if (revocation && !present(revocationDefinition)) throw unavailable('Revocation registry chưa được công bố trên registry')
  if (revocation && !present(statusList)) throw unavailable('Revocation status list chưa được công bố trên registry')

  const publisher = schema.publisher
  const owners = [definition.publisher, revocationDefinition?.publisher, statusList?.publisher].filter(Boolean)
  if (owners.some((owner) => owner !== publisher)) throw unavailable('Các object trên registry thuộc nhiều publisher khác nhau')
  if (definition.schemaId !== issuer.schemaId) throw unavailable('Credential definition trên registry trỏ tới schema khác')

  const objects = {
    schema: checkedDocument(schema, 'Schema'),
    definition: checkedDocument(definition, 'Credential definition'),
    revocationDefinition: revocation ? checkedDocument(revocationDefinition, 'Revocation registry') : null,
    statusList: revocation ? checkedDocument(statusList, 'Status list') : null,
  }
  if (schema.document !== JSON.stringify(issuer.schema) || definition.document !== JSON.stringify(issuer.definition) ||
      (revocation && revocationDefinition.document !== JSON.stringify(revocation.definition))) {
    throw unavailable('Dữ liệu trên registry không khớp bộ khóa AnonCreds đang dùng. Cần công bố lại hoặc dùng DATA_DIR khớp.')
  }
  if (revocation && objects.statusList.revRegDefId !== revocation.id) {
    throw unavailable('Status list trên registry thuộc revocation registry khác')
  }
  const binding = issuerBinding(issuer.issuerId, publisher)
  // Chain là nguồn sự thật cho trạng thái thu hồi. `sync` chỉ cho biết bản cục bộ của issuer có theo kịp không.
  const sync = !revocation ? 'none'
    : objects.statusList.timestamp === revocation.status.timestamp ? 'in-sync'
      : objects.statusList.timestamp > revocation.status.timestamp ? 'chain-ahead' : 'chain-behind'

  const [schemaTx, definitionTx, revocationTx, statusTx] = await Promise.all([
    transactionOf(contract, 'SchemaRegistered', issuer.schemaId, Number(schema.blockNumber)),
    transactionOf(contract, 'CredentialDefinitionRegistered', issuer.credDefId, Number(definition.blockNumber)),
    revocation ? transactionOf(contract, 'RevocationRegistryDefinitionRegistered', revocation.id, Number(revocationDefinition.blockNumber)) : null,
    revocation ? transactionOf(contract, 'StatusListPublished', revocation.id, Number(statusList.blockNumber)) : null,
  ])
  const entry = (id, row, tx) => ({
    id, hash: row.documentHash, block: Number(row.blockNumber), registered_at: Number(row.registeredAt), tx,
  })
  const evidence = {
    source: 'chain',
    network: { name: chainConfig.name, chain_id: chainConfig.chainId, genesis_hash: health.genesisHash },
    registry_address: address, read_at_block: health.blockNumber, read_at: Date.now() / 1000,
    publisher, issuer_id: issuer.issuerId, issuer_binding: binding,
    schema: entry(issuer.schemaId, schema, schemaTx),
    credential_definition: entry(issuer.credDefId, definition, definitionTx),
    revocation_registry: revocation ? entry(revocation.id, revocationDefinition, revocationTx) : null,
    status_list: revocation ? { ...entry(revocation.id, statusList, statusTx), timestamp: objects.statusList.timestamp, sync } : null,
  }
  return {
    schemaId: issuer.schemaId, credDefId: issuer.credDefId, source: 'chain', issuerAddress: publisher,
    schema: objects.schema, definition: objects.definition,
    revocation: revocation ? { id: revocation.id, definition: objects.revocationDefinition, status: objects.statusList } : null,
    evidence,
  }
}

function readLocal(issuer) {
  const revocation = issuer.revocation
  return {
    schemaId: issuer.schemaId, credDefId: issuer.credDefId, source: 'local',
    schema: issuer.schema, definition: issuer.definition,
    revocation: revocation ? { id: revocation.id, definition: revocation.definition, status: revocation.status } : null,
    evidence: {
      source: 'local', network: null, registry_address: null, read_at_block: null, read_at: Date.now() / 1000,
      publisher: null, issuer_id: issuer.issuerId, issuer_binding: 'unbound',
      schema: { id: issuer.schemaId, hash: hash(JSON.stringify(issuer.schema)) },
      credential_definition: { id: issuer.credDefId, hash: hash(JSON.stringify(issuer.definition)) },
      revocation_registry: revocation ? { id: revocation.id, hash: hash(JSON.stringify(revocation.definition)) } : null,
      status_list: revocation ? { id: revocation.id, timestamp: revocation.status.timestamp, sync: 'in-sync' } : null,
    },
  }
}

/**
 * Nguồn sự thật cho Holder và Verifier. Ở chế độ chain, mọi object và status list được đọc lại từ
 * contract tại một block cố định rồi đối chiếu băm, publisher và bộ khóa issuer. Lỗi trả 503, không
 * có đường lui về dữ liệu cục bộ.
 */
export async function resolvePublicObjects() {
  const { issuer } = store.data
  if (chainConfig.mode === 'local') return readLocal(issuer)
  try {
    return await readFromChain(issuer)
  } catch (error) {
    throw mapFailure(error)
  }
}

export async function activeSchema() {
  const objects = await resolvePublicObjects()
  return {
    attributes: attributes.filter((attribute) => objects.schema.attrNames.includes(attribute)),
    conditions: ['credValid', ...Object.keys(dateAttributes).filter((key) => objects.schema.attrNames.includes(dateAttributes[key])),
      ...(objects.revocation ? ['notRevoked'] : [])],
    source: objects.source, name: schemaName, version: objects.schema.version,
    schema_id: objects.schemaId, issuer: objects.issuerAddress ?? objects.schema.issuerId,
    evidence: objects.evidence,
  }
}

export async function schemas() {
  if (chainConfig.mode === 'local') {
    const { issuer } = store.data
    return {
      chain: 'Local', chain_id: null, registry_address: null,
      schemas: [{
        id: issuer.schemaId, name: schemaName, version: issuer.schema.version, attributes: issuer.schema.attrNames,
        issuer: issuer.issuerId, registered_at: null, block: null, fingerprint: hash(JSON.stringify(issuer.schema)),
        credential_definitions: [{
          id: issuer.credDefId, issuer: issuer.issuerId, registered_at: null, block: null,
          attributes: issuer.schema.attrNames, revocation_registries: [],
        }],
      }],
    }
  }
  try {
    await assertNetwork()
    const address = registryAddress()
    if (!address) throw unavailable(`Registry chưa được triển khai trên ${networkLabel()}`)
    const contract = await contractAt(address)
    const [schemaCount, definitionCount, revocationCount] = await Promise.all([
      contract.schemaCount(), contract.credentialDefinitionCount(), contract.revocationRegistryDefinitionCount(),
    ])
    if ([schemaCount, definitionCount, revocationCount].some((count) => count > BigInt(MAX_LISTED))) {
      throw unavailable(`Registry vượt ${MAX_LISTED} object mỗi loại; cần phân trang trước khi liệt kê`)
    }
    const ids = (getter, count) => Promise.all(Array.from({ length: Number(count) }, (_, index) => contract[getter](index)))
    const [schemaIds, definitionIds, revocationIds] = await Promise.all([
      ids('schemaIds', schemaCount), ids('credentialDefinitionIds', definitionCount),
      ids('revocationRegistryDefinitionIds', revocationCount),
    ])
    const [schemaRows, definitionRows, revocationRows] = await Promise.all([
      Promise.all(schemaIds.map((id) => contract.getSchema(id))),
      Promise.all(definitionIds.map((id) => contract.getCredentialDefinition(id))),
      Promise.all(revocationIds.map((id) => contract.getRevocationRegistryDefinition(id))),
    ])
    const revocationsByDefinition = new Map()
    revocationRows.forEach((row, index) => {
      const group = revocationsByDefinition.get(row.credDefId) ?? []
      group.push({ id: revocationIds[index], block: Number(row.blockNumber), registered_at: Number(row.registeredAt), hash: row.documentHash })
      revocationsByDefinition.set(row.credDefId, group)
    })
    const list = []
    schemaRows.forEach((row, index) => {
      const document = JSON.parse(row.document)
      if (!Array.isArray(document.attrNames) || typeof document.name !== 'string' || typeof document.version !== 'string') return
      list.push({
        id: schemaIds[index], name: document.name, version: document.version, attributes: document.attrNames,
        issuer: row.publisher, issuer_id: document.issuerId, registered_at: Number(row.registeredAt),
        block: Number(row.blockNumber), fingerprint: row.documentHash,
        credential_definitions: definitionRows.flatMap((definition, position) => definition.schemaId === schemaIds[index] ? [{
          id: definitionIds[position], issuer: definition.publisher, registered_at: Number(definition.registeredAt),
          block: Number(definition.blockNumber), hash: definition.documentHash, attributes: document.attrNames,
          revocation_registries: revocationsByDefinition.get(definitionIds[position]) ?? [],
        }] : []),
      })
    })
    return { chain: chainConfig.name, chain_id: chainConfig.chainId, registry_address: address, schemas: list }
  } catch (error) {
    throw mapFailure(error)
  }
}

/* ---------------------------------------------------------------- ghi lên chain */

function appendLog(entry) {
  store.update((state) => {
    state.publication.log = [...(state.publication.log ?? []), { ...entry, at: Date.now() / 1000 }].slice(-100)
  })
}

async function send(kind, detail, action) {
  let transaction
  try {
    transaction = await action(await feeOverrides())
    const receipt = await transaction.wait(1, WAIT_MS)
    if (!receipt || receipt.status !== 1) throw new Error('Giao dịch thất bại')
    appendLog({ kind, detail, hash: transaction.hash, block: receipt.blockNumber, gas: Number(receipt.gasUsed), state: 'confirmed' })
    return receipt
  } catch (error) {
    appendLog({ kind, detail, hash: transaction?.hash ?? null, state: 'failed', error: error?.shortMessage || error?.message })
    throw new Error(`Giao dịch ${kind} lên registry không hoàn tất: ${error?.shortMessage || error?.message}`)
  }
}

async function deployContract() {
  const artifact = await loadArtifact()
  const factory = new ContractFactory(artifact.abi, artifact.bytecode, signer)
  const receipt = await send('deploy', 'Triển khai CredentialRegistry', async (overrides) => {
    const deployed = await factory.deploy(overrides)
    return deployed.deploymentTransaction()
  })
  return receipt.contractAddress
}

/** Địa chỉ registry dùng được: cấu hình tường minh, hoặc bản đã tự triển khai và còn tồn tại trên đúng mạng. */
async function usableAddress(health) {
  if (chainConfig.registryAddress) {
    await contractAt(chainConfig.registryAddress)
    return chainConfig.registryAddress
  }
  const { address, network } = store.data.publication
  if (!address || (network?.genesisHash && network.genesisHash !== health.genesisHash)) return ''
  try {
    await contractAt(address)
    return address
  } catch {
    return ''
  }
}

/** Công bố những object còn thiếu theo thứ tự phụ thuộc, rồi đọc lại toàn bộ để đối chiếu. */
async function publishMissing() {
  if (!signer) throw new Error('Cần khóa publisher để công bố registry')
  const health = await networkHealth()
  if (!health.reachable || health.error) throw new Error(health.error || `Không kết nối được mạng ${networkLabel()}`)
  const { issuer } = store.data
  let address = await usableAddress(health)
  if (!address) address = await deployContract()
  store.update((state) => {
    const previous = state.publication.network
    if (previous?.genesisHash && previous.genesisHash !== health.genesisHash) state.publication.log = []
    state.publication.address = chainConfig.registryAddress ? state.publication.address : address
    state.publication.network = { chainId: chainConfig.chainId, genesisHash: health.genesisHash }
  })
  verifiedCode.add(address)
  const contract = await contractAt(address, signer)
  if (!(await contract.isPublisher(signer.address))) {
    throw new Error(`Tài khoản ${signer.address} chưa được cấp quyền publisher trên registry`)
  }
  const revocation = issuer.revocation
  if (!present(await contract.getSchema(issuer.schemaId))) {
    await send('schema', issuer.schemaId, (o) => contract.registerSchema(issuer.schemaId, JSON.stringify(issuer.schema), o))
  }
  if (!present(await contract.getCredentialDefinition(issuer.credDefId))) {
    await send('credential_definition', issuer.credDefId,
      (o) => contract.registerCredentialDefinition(issuer.credDefId, issuer.schemaId, JSON.stringify(issuer.definition), o))
  }
  if (revocation) {
    if (!present(await contract.getRevocationRegistryDefinition(revocation.id))) {
      await send('revocation_registry', revocation.id,
        (o) => contract.registerRevocationRegistryDefinition(revocation.id, issuer.credDefId, JSON.stringify(revocation.definition), o))
    }
    await reconcileStatusList(contract)
  }
  statusCache = undefined
  await resolvePublicObjects()
}

/**
 * Đưa status list của chain và của issuer về cùng một bản. Chain mới hơn khi tiến trình dừng giữa
 * lúc giao dịch được xác nhận và lúc ghi state: nhận bản chain vì chỉ publisher của ta ghi được.
 */
async function reconcileStatusList(contract) {
  const revocation = store.data.issuer.revocation
  const onchain = await contract.latestStatusList(revocation.id)
  const local = revocation.status
  if (!present(onchain) || onchain.timestamp < BigInt(local.timestamp)) {
    await send('status_list', `timestamp ${local.timestamp}`,
      (o) => contract.publishStatusList(revocation.id, local.timestamp, JSON.stringify(local), o))
    return
  }
  if (onchain.timestamp === BigInt(local.timestamp)) {
    if (onchain.document !== JSON.stringify(local)) throw new Error('Status list trên registry khác bản của Hust ở cùng timestamp')
    return
  }
  const adopted = checkedDocument(onchain, 'Status list')
  if (onchain.publisher !== signer.address || adopted.revRegDefId !== revocation.id) {
    throw new Error('Status list mới hơn trên registry không do Hust này công bố')
  }
  store.update((state) => {
    state.issuer.revocation.status = adopted
    for (const item of Object.values(state.issuance)) {
      if (Number.isInteger(item.revocationIndex) && adopted.revocationList[item.revocationIndex] !== 0 && !item.revoked_at) {
        item.revoked_at = adopted.timestamp
      }
    }
  })
}

/**
 * Công bố status list mới rồi mới ghi vào state cục bộ. Giao dịch lỗi thì state không đổi và thử lại
 * an toàn. Nếu ghi state lỗi sau khi chain đã nhận, reconcile lúc khởi động sẽ nhận bản chain.
 */
export function publishRevocation(buildStatus, commit) {
  return exclusive(async () => {
    const status = buildStatus(store.data.issuer)
    if (!status) return commit(null)
    let transaction
    if (chainConfig.mode === 'chain') {
      try {
        await assertNetwork()
        const { revocation } = store.data.issuer
        const contract = await contractAt(registryAddress(), signer)
        const receipt = await send('status_list', `thu hồi, timestamp ${status.timestamp}`,
          (o) => contract.publishStatusList(revocation.id, status.timestamp, JSON.stringify(status), o))
        transaction = { tx: receipt.hash, block: receipt.blockNumber }
      } catch (error) {
        throw error instanceof RequestError ? error : unavailable(`Không công bố được trạng thái thu hồi lên registry: ${error.message}`)
      }
      statusCache = undefined
    }
    return commit(status, transaction)
  })
}

export function queuePublication() {
  if (chainConfig.mode === 'local') throw new RequestError(409, 'Registry đang ở chế độ cục bộ, chưa cấu hình mạng blockchain')
  if (!signer) throw new RequestError(503, 'Thiếu khóa publisher của registry')
  if (!publishing) {
    bootstrapError = undefined
    publishing = exclusive(publishMissing).then(() => { ready = true }, (error) => {
      ready = false
      bootstrapError = error.message
      console.error('Registry publication failed:', error.message)
    }).finally(() => { publishing = undefined })
  }
  return { queued: true }
}

/** Khởi động registry: thử công bố lại cho tới khi chain sẵn sàng. */
export function startRegistry() {
  if (chainConfig.mode === 'local') return
  const attempt = () => {
    queuePublication()
    publishing?.then(() => {
      if (!ready) setTimeout(attempt, 5000).unref()
    })
  }
  attempt()
}

export async function readiness() {
  if (chainConfig.mode === 'local') return { ready: true, mode: 'local' }
  if (!ready) return { ready: false, mode: 'chain', reason: bootstrapError || 'Đang công bố registry' }
  const health = await networkHealth()
  return health.reachable && !health.error
    ? { ready: true, mode: 'chain', block: health.blockNumber }
    : { ready: false, mode: 'chain', reason: health.error || 'Mất kết nối blockchain' }
}

/* ---------------------------------------------------------------- trạng thái cho giao diện */

function networkView(health) {
  return {
    name: chainConfig.name, chain_id: chainConfig.chainId, rpc_reachable: Boolean(health?.reachable && !health.error),
    block_number: health?.blockNumber ?? null, genesis_hash: health?.genesisHash ?? null, error: health?.error ?? null,
    explorer_url: chainConfig.explorerUrl || null,
  }
}

export async function registryInfo() {
  if (chainConfig.mode === 'local') {
    return { mode: 'local', network: null, registry_address: null, issuer_id: store.data.issuer.issuerId, ready: true }
  }
  const health = await networkHealth()
  return {
    mode: 'chain', network: networkView(health), registry_address: registryAddress() || null,
    issuer_id: store.data.issuer.issuerId, publisher: signer?.address ?? null, ready,
    error: ready ? null : bootstrapError ?? null,
  }
}

export async function registryStatus() {
  if (statusCache && statusCache.until > Date.now()) return statusCache.value
  const { publication, issuer } = store.data
  const base = {
    mode: chainConfig.mode, busy: Boolean(publishing), can_publish: Boolean(signer), address: registryAddress() || null,
    issuer_address: signer?.address ?? null, schema_id: issuer.schemaId, cred_def_id: issuer.credDefId,
    revocation_id: issuer.revocation?.id ?? null, attributes: issuer.schema.attrNames, issuer_id: issuer.issuerId,
    schema_fingerprint: hash(JSON.stringify(issuer.schema)), log: [...(publication.log ?? [])].reverse(),
  }
  if (chainConfig.mode === 'local') {
    return { ...base, state: 'local', network: null, evidence: readLocal(issuer).evidence, error: null }
  }
  const health = await networkHealth()
  let evidence = null
  let error = bootstrapError ?? null
  try {
    evidence = (await resolvePublicObjects()).evidence
  } catch (failure) {
    error = failure.message
  }
  const value = {
    ...base, network: networkView(health), evidence, error: evidence ? null : error,
    state: publishing ? 'publishing' : evidence ? 'published' : error ? 'error' : 'not_published',
  }
  statusCache = { until: Date.now() + 2000, value }
  return value
}

/* ---------------------------------------------------------------- explorer nội bộ */

async function blockTime(number) {
  if (blockCache.has(number)) return blockCache.get(number)
  const block = await provider.getBlock(number)
  blockCache.set(number, block.timestamp)
  return block.timestamp
}

const plain = (value) => (typeof value === 'bigint' ? Number(value) : value)

function decode(fragment, args) {
  return Object.fromEntries(fragment.inputs.map((input, index) => [input.name, plain(args[index])]))
}

const LOG_RANGE = 1000

/** Khối đầu tiên cần quét: lúc contract được triển khai, hoặc lúc schema của issuer được ghi. */
async function firstBlock(contract, address) {
  const { publication, issuer } = store.data
  const deployed = publication.address === address
    ? publication.log?.find((entry) => entry.kind === 'deploy' && entry.state === 'confirmed')?.block
    : undefined
  if (Number.isInteger(deployed)) return deployed
  const registered = Number((await contract.getSchema(issuer.schemaId)).blockNumber)
  return registered || Math.max(0, (await provider.getBlockNumber()) - LOG_RANGE * 10)
}

/** Lấy log mới nhất theo từng đoạn khối, vì RPC giới hạn độ dài khoảng eth_getLogs. */
async function recentLogs(contract, address, count) {
  const floor = await firstBlock(contract, address)
  let to = await provider.getBlockNumber()
  let range = LOG_RANGE
  const logs = []
  while (to >= floor && logs.length < count) {
    const from = Math.max(floor, to - range + 1)
    try {
      logs.unshift(...await contract.queryFilter('*', from, to))
    } catch (error) {
      if (range <= 10) throw error
      range = Math.floor(range / 2)
      continue
    }
    to = from - 1
  }
  return logs.slice(-count).reverse()
}

export async function registryEvents({ limit } = {}) {
  if (chainConfig.mode === 'local') throw new RequestError(409, 'Chế độ cục bộ không có giao dịch blockchain')
  const count = Number.isInteger(limit) && limit > 0 && limit <= 100 ? limit : 50
  try {
    await assertNetwork()
    const address = registryAddress()
    if (!address) throw unavailable(`Registry chưa được triển khai trên ${networkLabel()}`)
    const contract = await contractAt(address)
    const logs = await recentLogs(contract, address, count)
    return await Promise.all(logs.map(async (log) => ({
      event: log.fragment.name, block: log.blockNumber, tx: log.transactionHash, at: await blockTime(log.blockNumber),
      data: decode(log.fragment, log.args),
    })))
  } catch (error) {
    throw mapFailure(error)
  }
}

export async function registryTransaction({ hash: txHash }) {
  if (chainConfig.mode === 'local') throw new RequestError(409, 'Chế độ cục bộ không có giao dịch blockchain')
  if (typeof txHash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(txHash)) throw new RequestError(400, 'Mã giao dịch không hợp lệ')
  try {
    await assertNetwork()
    const address = registryAddress()
    const [transaction, receipt] = await Promise.all([provider.getTransaction(txHash), provider.getTransactionReceipt(txHash)])
    if (!transaction) throw new RequestError(404, 'Không tìm thấy giao dịch')
    const toRegistry = transaction.to?.toLowerCase() === address.toLowerCase()
    const deploysRegistry = !transaction.to && receipt?.contractAddress?.toLowerCase() === address.toLowerCase()
    if (!toRegistry && !deploysRegistry) throw new RequestError(404, 'Giao dịch này không thuộc registry của Hust Identify')
    const { abi } = await loadArtifact()
    const contractInterface = new Interface(abi)
    const decoded = toRegistry ? contractInterface.parseTransaction({ data: transaction.data }) : null
    const events = (receipt?.logs ?? []).flatMap((log) => {
      const parsed = log.address.toLowerCase() === address.toLowerCase() ? contractInterface.parseLog(log) : null
      return parsed ? [{ event: parsed.name, data: decode(parsed.fragment, parsed.args) }] : []
    })
    return {
      hash: transaction.hash, from: transaction.from, to: transaction.to, contract_address: receipt?.contractAddress ?? null,
      method: decoded?.name ?? 'deploy', input_bytes: (transaction.data.length - 2) / 2, nonce: transaction.nonce,
      status: receipt ? (receipt.status === 1 ? 'confirmed' : 'failed') : 'pending',
      block: receipt?.blockNumber ?? null, block_hash: receipt?.blockHash ?? null,
      gas_used: receipt ? Number(receipt.gasUsed) : null, at: receipt ? await blockTime(receipt.blockNumber) : null, events,
    }
  } catch (error) {
    throw mapFailure(error)
  }
}
