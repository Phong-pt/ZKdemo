import { rpcCall } from './rpc'

export interface IdentityAttributes {
  cccd: string
  name: string
  dob: string
  sex: string
  nationality: string
  origin: string
  residence: string
  expiry: string
}

export interface IssuanceRequest {
  id: string
  status: 'pending' | 'signed' | 'issued' | 'rejected' | 'expired'
  identity: Record<string, string> | null
  reason?: string | null
}

export interface VerifyResponse {
  verified: boolean
  revealed: Record<string, string>
}

export type ProofFormat = 'anoncreds' | 'w3c-vc'

export interface VerificationSession {
  id: string
  name: string
  org_name: string
  purpose: string
  format?: ProofFormat
  revealed_attrs: string[]
  conditions: string[]
  minimum_age?: number
  status: 'pending' | 'verified' | 'rejected' | 'declined' | 'expired'
  expires_at: number
  created_at: number
  disclosed_attrs: string[]
  result: VerifyResponse | null
}

export interface VerifierLoginResponse {
  authorized: boolean
  org_name: string | null
  email: string
}

export interface MeResponse {
  email: string
  name: string
  wallet_id: string
  has_credential: boolean
  credential_revoked?: boolean
  identity: Record<string, string> | null
  wallet_ready: boolean
  has_passkey: boolean
  wallet_locked: boolean
}

export interface PasskeyCreationOptions {
  rp: { id: string; name: string }
  user: { id: string; name: string; displayName: string }
  challenge: string
  excludeCredentials?: { id: string; type: string; transports?: string[] }[]
}

export interface PasskeyRequestOptions {
  challenge: string
  rpId: string
  allowCredentials?: { id: string; type: string; transports?: string[] }[]
}

export interface ConfigResponse {
  google_client_id: string
  verifier_domains: string[]
}

export interface ActiveSchemaResponse {
  attributes: string[]
  conditions?: string[]
  source: 'chain' | 'local'
  name: string
  version: string
  schema_id: string | null
  issuer: string | null
}

export interface RegisteredSchema {
  id: string
  name: string
  version: string
  attributes: string[]
  issuer: string
  registered_at: number | null
  fingerprint: string
  credential_definitions: Array<{
    id: string
    issuer: string
    registered_at: number | null
    attributes: string[]
  }>
}

export interface RegistrySchemasResponse {
  chain: string
  chain_id: number | null
  registry_address: string | null
  schemas: RegisteredSchema[]
}

let authToken: string | undefined
let walletUnlock: string | undefined

export function setWalletUnlock(token: string | null) { walletUnlock = token ?? undefined }

export function setAuthToken(token: string | null) {
  if (token !== (authToken ?? null)) walletUnlock = undefined
  authToken = token ?? undefined
}

function call<T>(method: string, input?: object): Promise<T> {
  return rpcCall<T>(method, input, { token: authToken, walletUnlock })
}

export const apiClient = {
  createRequest: (request: { name: string; purpose: string; revealed_attrs: string[]; conditions: string[]; minimum_age?: number; format?: ProofFormat }) =>
    call<VerificationSession>('presentation.create', request),
  listRequests: () => call<VerificationSession[]>('presentation.list'),
  getRequest: (id: string) => call<VerificationSession>('presentation.get', { id }),
  approveRequest: (id: string, attrs: string[]) =>
    call<VerificationSession>('presentation.approve', { id, revealed_attrs: attrs }),
  declineRequest: (id: string) => call<VerificationSession>('presentation.decline', { id }),
  config: () => call<ConfigResponse>('system.config'),
  activeSchema: () => call<ActiveSchemaResponse>('registry.schema'),
  registrySchemas: () => call<RegistrySchemasResponse>('registry.schemas'),
  ekycLookup: (cccd: string) => call<{ origin: string; expiry: string }>('ekyc.lookup', { cccd }),
  ekycDemoRecord: () => call<IdentityAttributes>('ekyc.demoRecord'),
  submitIssuance: (identity: IdentityAttributes) => call<IssuanceRequest>('wallet.submitIssuance', identity),
  currentIssuance: () => call<(IssuanceRequest & { attributes: IdentityAttributes }) | null>('wallet.currentIssuance'),
  cancelIssuance: (id: string) => call<IssuanceRequest>('wallet.cancelIssuance', { id }),
  pollIssuance: (id: string) => call<IssuanceRequest>('wallet.getIssuance', { id }),
  completeIssuance: (id: string) => call<IssuanceRequest>('wallet.completeIssuance', { id }),
  exportW3c: () => call<Record<string, unknown>>('wallet.exportW3c'),
  verifierLogin: () => call<VerifierLoginResponse>('verifier.login'),
  me: () => call<MeResponse>('wallet.me'),
  passkeyRegisterOptions: () => call<PasskeyCreationOptions>('passkey.registerOptions'),
  passkeyRegisterVerify: (credential: object) =>
    call<{ verified: boolean; unlock_token: string }>('passkey.register', credential),
  passkeyLoginOptions: () => call<PasskeyRequestOptions>('passkey.loginOptions'),
  passkeyLoginVerify: (credential: object) =>
    call<{ verified: boolean; unlock_token: string }>('passkey.login', credential),
  passkeySkip: () => call<{ saved: boolean }>('passkey.skip'),
}
