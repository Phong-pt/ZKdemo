import { randomUUID } from 'node:crypto'
import { chainConfig, signer } from './chain.js'
import { dateNumber } from './identity-dates.js'
import { createRevocationRegistry, credentialWitness, withRevocationConfig } from './revocation.js'
import {
  Credential, CredentialDefinition, CredentialOffer, CredentialRequest, LinkSecret,
  NativeAnoncreds, Nonce, Presentation, Schema,
} from '@hyperledger/anoncreds-nodejs'

export const attributes = ['cccd', 'name', 'dob', 'sex', 'nationality', 'origin', 'residence', 'expiry']
export const schemaName = 'nationalIdentity'
export const schemaVersion = '2.0'
export const dateAttributes = { age: 'birth_date_yyyymmdd', unexpired: 'expiry_date_yyyymmdd' }
export { LinkSecret, Nonce }

/**
 * Issuer ID gắn với khóa ký giao dịch registry để Verifier chứng minh người công bố object chính là
 * chủ của ID: did:ethr:<chainId hex>:<address>. ANONCREDS_ISSUER_ID ghi đè khi cần định danh khác.
 */
export function defaultIssuerId() {
  if (process.env.ANONCREDS_ISSUER_ID) return process.env.ANONCREDS_ISSUER_ID
  if (signer) return `did:ethr:0x${chainConfig.chainId.toString(16)}:${signer.address}`
  return 'did:example:nxcred'
}

export function createIssuer() {
  const issuerId = defaultIssuerId()
  const schemaId = `${issuerId}/anoncreds/v0/SCHEMA/${schemaName}/${schemaVersion}`
  const tag = `nxcred-${randomUUID()}`
  const credDefId = `${issuerId}/anoncreds/v0/CLAIM_DEF/${tag}`
  const schema = Schema.create({
    name: schemaName, version: schemaVersion, issuerId, attributeNames: [...attributes, ...Object.values(dateAttributes)],
  })
  try {
    const keys = CredentialDefinition.create({ schema, schemaId, signatureType: 'CL', tag, issuerId, supportRevocation: true })
    const { credentialDefinition, credentialDefinitionPrivate, keyCorrectnessProof } = keys
    try {
      const issuer = {
        issuerId, schemaId, credDefId, tag, schema: schema.toJson(),
        definition: credentialDefinition.toJson(), privateDefinition: credentialDefinitionPrivate.toJson(),
        keyProof: keyCorrectnessProof.toJson(),
      }
      issuer.revocation = createRevocationRegistry(issuer)
      return issuer
    } finally {
      for (const object of Object.values(keys)) object.handle.clear()
    }
  } finally {
    schema.handle.clear()
  }
}

export function createOffer(issuer) {
  const offer = CredentialOffer.create({
    schemaId: issuer.schemaId, credentialDefinitionId: issuer.credDefId, keyCorrectnessProof: issuer.keyProof,
  })
  try {
    return offer.toJson()
  } finally {
    offer.handle.clear()
  }
}

export function requestCredential(issuer, offer, linkSecret) {
  const { credentialRequest, credentialRequestMetadata } = CredentialRequest.create({
    entropy: randomUUID(), credentialDefinition: issuer.definition, linkSecret,
    linkSecretId: 'wallet', credentialOffer: offer,
  })
  try {
    return { request: credentialRequest.toJson(), metadata: credentialRequestMetadata.toJson() }
  } finally {
    credentialRequest.handle.clear()
    credentialRequestMetadata.handle.clear()
  }
}

export function issueCredential(issuer, item) {
  const raw = { ...item.attributes }
  if (issuer.schema.attrNames.includes(dateAttributes.age)) raw[dateAttributes.age] = String(dateNumber(raw.dob))
  if (issuer.schema.attrNames.includes(dateAttributes.unexpired)) raw[dateAttributes.unexpired] = String(dateNumber(raw.expiry))
  const credential = withRevocationConfig(issuer.revocation, item.revocationIndex, (revocationConfiguration) =>
    Credential.create({
      credentialDefinition: issuer.definition, credentialDefinitionPrivate: issuer.privateDefinition,
      credentialOffer: item.offer, credentialRequest: item.request, attributeRawValues: raw, revocationConfiguration,
    }))
  try {
    return credential.toJson()
  } finally {
    credential.handle.clear()
  }
}

export function processCredential(issuer, item, linkSecret) {
  const credential = Credential.fromJson(item.signedCredential)
  try {
    return credential.process({
      credentialRequestMetadata: item.metadata, linkSecret, credentialDefinition: issuer.definition,
      revocationRegistryDefinition: issuer.revocation?.definition,
    }).toJson()
  } finally {
    credential.handle.clear()
  }
}

export function presentationRequest(credDefId, nonce, selected, predicates = {}, nonRevokedAt) {
  const restrictions = [{ cred_def_id: credDefId }]
  // An empty disclosure still proves possession of a credential via an unrevealed attribute.
  const names = selected.length || Object.keys(predicates).length ? selected : ['cccd']
  return {
    nonce,
    name: 'Hust Identify',
    version: '1.0',
    ver: '2.0',
    requested_attributes: Object.fromEntries(names.map((name) => [
      name, { name, restrictions },
    ])),
    requested_predicates: Object.fromEntries(Object.entries(predicates).map(([referent, predicate]) => [
      referent, { ...predicate, restrictions },
    ])),
    ...(nonRevokedAt === undefined ? {} : { non_revoked: { from: nonRevokedAt, to: nonRevokedAt } }),
  }
}

function publicInputs({ schema, definition, schemaId, credDefId }) {
  return { schemas: { [schemaId]: schema }, credentialDefinitions: { [credDefId]: definition } }
}

export function createPresentation(publicObjects, wallet, request, selected, revocation) {
  const entry = { credential: wallet.credential }
  if (request.non_revoked) {
    entry.timestamp = revocation.status.timestamp
    entry.revocationState = credentialWitness(revocation, wallet.revocationIndex)
  }
  const presentation = Presentation.create({
    ...publicInputs(publicObjects),
    presentationRequest: request,
    linkSecret: wallet.linkSecret,
    credentials: [entry],
    credentialsProve: [
      ...Object.keys(request.requested_attributes).map((referent) => ({
        entryIndex: 0, referent, isPredicate: false, reveal: selected.includes(referent),
      })),
      ...Object.keys(request.requested_predicates).map((referent) => ({
        entryIndex: 0, referent, isPredicate: true, reveal: false,
      })),
    ],
    selfAttest: {},
  })
  try {
    return presentation.toJson()
  } finally {
    presentation.handle.clear()
  }
}

export function verifyPresentation(publicObjects, request, proof, selected, revocation) {
  const presentation = Presentation.fromJson(proof)
  try {
    const rejected = { verified: false, revealed: {} }
    const revocationInputs = request.non_revoked ? {
      revocationRegistryDefinitions: { [revocation.id]: revocation.definition },
      revocationStatusLists: [revocation.status],
    } : {}
    if (!presentation.verify({ ...publicInputs(publicObjects), ...revocationInputs, presentationRequest: request })) return rejected
    const proofAttributes = proof.requested_proof.revealed_attrs
    if (Object.keys(proofAttributes).length !== selected.length) return rejected
    const values = selected.map((name) => proofAttributes[name])
    if (values.some((value) => !value || typeof value.raw !== 'string')) return rejected
    const encoded = NativeAnoncreds.instance.encodeCredentialAttributes({ attributeRawValues: values.map(({ raw }) => raw) })
    if (values.some((value, index) => value.encoded !== encoded[index])) return rejected
    return { verified: true, revealed: Object.fromEntries(selected.map((name, index) => [name, values[index].raw])) }
  } finally {
    presentation.handle.clear()
  }
}
