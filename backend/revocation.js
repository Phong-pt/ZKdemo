import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  CredentialRevocationConfig, CredentialRevocationState, RevocationRegistryDefinition,
  RevocationRegistryDefinitionPrivate, RevocationStatusList,
} from '@hyperledger/anoncreds-nodejs'

const tailsDirectory = resolve(process.env.DATA_DIR || 'data', 'tails')
const publicUrl = () => (process.env.PUBLIC_URL || `http://localhost:${process.env.PORT || 8000}`).replace(/\/$/, '')
const tailsHashPattern = /^[1-9A-HJ-NP-Za-km-z]{32,64}$/

/** URL công khai của tệp tails. Holder và Verifier tải từ đây theo tailsLocation trong definition. */
export const tailsUrl = (hash) => `${publicUrl()}/tails/${hash}`

export function tailsFile(hash) {
  return tailsHashPattern.test(hash) ? resolve(tailsDirectory, hash) : null
}

/** Đưa tailsLocation từ đường dẫn cục bộ về URL công khai để định nghĩa công bố được trên registry. */
export function withPublicTails(definition) {
  const { tailsHash, tailsLocation } = definition.value
  if (tailsLocation === tailsUrl(tailsHash)) return definition
  return { ...definition, value: { ...definition.value, tailsLocation: tailsUrl(tailsHash) } }
}
const timestamp = () => Math.floor(Date.now() / 1000)
const clear = (...objects) => objects.forEach((object) => object?.handle.clear())

export const indexRevoked = (status, index) => Boolean(status && index && status.revocationList[index] !== 0)

export function credentialRevoked(issuer, wallet) {
  return indexRevoked(issuer?.revocation?.status, wallet?.revocationIndex)
}

export function createRevocationRegistry(issuer) {
  mkdirSync(tailsDirectory, { recursive: true, mode: 0o700 })
  const id = `${issuer.issuerId}/anoncreds/v0/REV_REG_DEF/${issuer.tag}`
  const { revocationRegistryDefinition: definition, revocationRegistryDefinitionPrivate: privateDefinition } =
    RevocationRegistryDefinition.create({
      credentialDefinition: issuer.definition, credentialDefinitionId: issuer.credDefId,
      tag: issuer.tag, issuerId: issuer.issuerId, revocationRegistryType: 'CL_ACCUM',
      maximumCredentialNumber: 128, tailsDirectoryPath: tailsDirectory,
    })
  let status
  try {
    status = RevocationStatusList.create({
      credentialDefinition: issuer.definition, revocationRegistryDefinitionId: id,
      revocationRegistryDefinition: definition, revocationRegistryDefinitionPrivate: privateDefinition,
      issuerId: issuer.issuerId, issuanceByDefault: true, timestamp: timestamp(),
    })
    return {
      id, definition: withPublicTails(definition.toJson()), privateDefinition: privateDefinition.toJson(),
      status: status.toJson(), nextIndex: 1,
    }
  } finally {
    clear(status, privateDefinition, definition)
  }
}

export function withRevocationConfig(registry, registryIndex, action) {
  if (!registry) return action(undefined)
  let definition, privateDefinition, statusList
  try {
    definition = RevocationRegistryDefinition.fromJson(registry.definition)
    privateDefinition = RevocationRegistryDefinitionPrivate.fromJson(registry.privateDefinition)
    statusList = RevocationStatusList.fromJson(registry.status)
    return action(new CredentialRevocationConfig({ registryDefinition: definition,
      registryDefinitionPrivate: privateDefinition, statusList, registryIndex }))
  } finally {
    clear(statusList, privateDefinition, definition)
  }
}

/** Tính status list mới sau khi thu hồi `index`. Hàm thuần, chưa ghi gì vào state. */
export function revokeIndex(issuer, index) {
  const registry = issuer.revocation
  const status = RevocationStatusList.fromJson(registry.status)
  try {
    status.update({
      credentialDefinition: issuer.definition, revocationRegistryDefinition: registry.definition,
      revocationRegistryDefinitionPrivate: registry.privateDefinition, revoked: [index],
      timestamp: Math.max(timestamp(), registry.status.timestamp + 1),
    })
    return status.toJson()
  } finally {
    clear(status)
  }
}

export function credentialWitness(registry, index) {
  let definition, list, witness
  try {
    definition = RevocationRegistryDefinition.fromJson(registry.definition)
    list = RevocationStatusList.fromJson(registry.status)
    witness = CredentialRevocationState.create({
      revocationRegistryDefinition: definition, revocationStatusList: list, revocationRegistryIndex: index,
      tailsPath: resolve(tailsDirectory, definition.getTailsHash()),
    })
    return witness.toJson()
  } finally {
    clear(witness, list, definition)
  }
}
