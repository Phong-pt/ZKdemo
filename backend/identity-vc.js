import { randomBytes, randomUUID } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  Agent, ClaimFormat, JsonTransformer, W3cV2Credential, W3cV2DataIntegrityVerifiablePresentation, W3cV2Presentation,
} from '@credo-ts/core'
import { AskarModule } from '@credo-ts/askar'
import { agentDependencies } from '@credo-ts/node'
import { NativeAskar } from '@openwallet-foundation/askar-nodejs'
import { RequestError } from './auth.js'
import { dateNumber } from './identity-dates.js'
import { credentialRevoked } from './revocation.js'
import { store } from './store.js'

const suite = 'eddsa-jcs-2022'
const credentialName = 'Hust Identify Legal Name'
const domain = 'urn:nxcred:verifier'
let agentPromise
let issuanceQueue = Promise.resolve()

function walletPassword() {
  if (process.env.CREDO_STORE_KEY) return process.env.CREDO_STORE_KEY
  const path = resolve(process.env.DATA_DIR || 'data', 'credo.key')
  try {
    writeFileSync(path, randomBytes(32).toString('base64url'), { flag: 'wx', mode: 0o600 })
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
  }
  return readFileSync(path, 'utf8')
}

function getAgent() {
  agentPromise ??= (async () => {
    const agent = new Agent({
      config: { label: 'Hust Identify VC 2.0' },
      dependencies: agentDependencies,
      modules: {
        askar: new AskarModule({
          askar: NativeAskar,
          store: {
            id: 'nxcred',
            key: walletPassword(),
            database: { type: 'sqlite', config: { path: resolve(process.env.DATA_DIR || 'data', 'credo.db') } },
          },
        }),
      },
    })
    await agent.initialize()
    return agent
  })().catch((error) => {
    agentPromise = undefined
    throw error
  })
  return agentPromise
}

async function createDid(agent) {
  const { didState } = await agent.dids.create({
    method: 'key', options: { createKey: { type: { kty: 'OKP', crv: 'Ed25519' } } },
  })
  if (didState.state !== 'finished') throw new Error('Unable to create a Credo DID')
  return { did: didState.did, verificationMethod: didState.didDocument.verificationMethod[0].id }
}

function cardValidityEnd(expiry) {
  const date = String(dateNumber(expiry))
  const midnight = Date.parse(`${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6)}T00:00:00+07:00`)
  return new Date(midnight + 86400_000).toISOString()
}

async function ensureCredential(walletId) {
  const wallet = store.data.wallets[walletId]
  if (!wallet?.credential || !wallet.identity?.name) throw new RequestError(409, 'Ví chưa có credential đã được cấp')
  if (credentialRevoked(store.data.issuer, wallet)) throw new RequestError(422, 'Credential định danh đã bị thu hồi')
  const validUntil = cardValidityEnd(wallet.identity.expiry)
  if (Date.parse(validUntil) <= Date.now()) throw new RequestError(422, 'Credential định danh đã hết hạn')
  if (wallet.w3c) return wallet.w3c
  const agent = await getAgent()
  let issuer = store.data.w3cIssuer
  if (!issuer) {
    issuer = await createDid(agent)
    store.update((state) => { state.w3cIssuer = issuer })
  }
  const holder = await createDid(agent)
  const credential = new W3cV2Credential({
    id: `urn:uuid:${randomUUID()}`, type: ['VerifiableCredential'], name: credentialName,
    issuer: issuer.did,
    credentialSubject: { id: holder.did, name: wallet.identity.name },
    validFrom: new Date().toISOString(), validUntil,
  })
  const signed = await agent.w3cV2Credentials.signCredential({
    format: ClaimFormat.DiVc, cryptosuite: suite, credential, verificationMethod: issuer.verificationMethod,
  })
  const record = { holder, credential: signed.securedCredential }
  store.update((state) => { state.wallets[walletId].w3c = record })
  return record
}

function forWallet(walletId) {
  const work = issuanceQueue.then(() => ensureCredential(walletId))
  issuanceQueue = work.catch(() => {})
  return work
}

export async function exportIdentityVc({ id }) {
  const { credential } = await forWallet(id)
  if (credentialRevoked(store.data.issuer, store.data.wallets[id])) throw new RequestError(422, 'Credential định danh đã bị thu hồi')
  return credential
}

export async function presentIdentityVc(walletId, nonce) {
  const { holder, credential } = await forWallet(walletId)
  const agent = await getAgent()
  const presentation = new W3cV2Presentation({ holder: holder.did, verifiableCredential: [credential] })
  const signed = await agent.w3cV2Credentials.signPresentation({
    format: ClaimFormat.DiVp, cryptosuite: suite, presentation,
    verificationMethod: holder.verificationMethod, domain, challenge: nonce,
  })
  return signed.securedPresentation
}

export async function verifyIdentityVp(presentation, nonce) {
  const rejected = { verified: false, revealed: {} }
  const { w3cIssuer } = store.data
  if (!Array.isArray(presentation?.verifiableCredential)) return rejected
  const [credential, ...others] = presentation.verifiableCredential
  if (!w3cIssuer || !credential || others.length || credential.issuer !== w3cIssuer.did ||
      credential.name !== credentialName || credential.credentialSubject?.id !== presentation.holder ||
      !Number.isFinite(Date.parse(credential.validFrom)) || !Number.isFinite(Date.parse(credential.validUntil)) ||
      Date.parse(credential.validFrom) > Date.now() || Date.parse(credential.validUntil) <= Date.now()) return rejected

  const agent = await getAgent()
  const verified = await agent.w3cV2Credentials.verifyPresentation({
    presentation: new W3cV2DataIntegrityVerifiablePresentation({
      securedPresentation: presentation,
      resolvedPresentation: JsonTransformer.fromJSON(presentation, W3cV2Presentation, { validate: false }),
    }),
    challenge: nonce, domain, trustedIssuers: [{ method: 'did', issuance: w3cIssuer.did }],
  })
  if (!verified.isValid || typeof credential.credentialSubject.name !== 'string') return rejected
  return { verified: true, revealed: { name: credential.credentialSubject.name } }
}
