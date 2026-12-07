import type { GoogleAccount } from '@/services/authService'
import type { VerifiedIdentity } from '@/services/kycService'

export type Step =
  | 'landing'
  | 'google'
  | 'signedin'
  | 'install'
  | 'password'
  | 'passkey'
  | 'unlock'
  | 'wallet'
  | 'kycdoc'
  | 'handoff'
  | 'kycreview'
  | 'processing'
  | 'verified'

export type InstallState = 'idle' | 'busy' | 'done'
export type PasskeyState = 'idle' | 'scanning' | 'done'

export interface IdentityForm {
  cccd: string
  name: string
  dob: string
  sex: string
  nationality: string
  origin: string
  residence: string
  expiry: string
}

export interface WalletState {
  step: Step
  account: GoogleAccount | null
  install: InstallState
  installPct: number
  pw: string
  pw2: string
  passkey: PasskeyState
  hasPasskey: boolean
  credentialRevoked: boolean
  passkeyError: string | null
  loadError: string | null
  verifiedIdentity: VerifiedIdentity | null
  cardOpen: boolean
  handoffSessionId: string
  marks: number
  simulatingHandoff: boolean
  handoffError: string | null
  identityForm: IdentityForm
  proc: number
  processingError: string | null
}

export const EMPTY_IDENTITY_FORM: IdentityForm = {
  cccd: '',
  name: '',
  dob: '',
  nationality: '',
  sex: '',
  origin: '',
  residence: '',
  expiry: '',
}

export function createInitialWalletState(): WalletState {
  return {
    step: 'landing',
    account: null,
    install: 'idle',
    installPct: 0,
    pw: '',
    pw2: '',
    passkey: 'idle',
    hasPasskey: false,
    credentialRevoked: false,
    passkeyError: null,
    loadError: null,
    verifiedIdentity: null,
    cardOpen: false,
    handoffSessionId: crypto.randomUUID(),
    marks: 0,
    simulatingHandoff: false,
    handoffError: null,
    identityForm: { ...EMPTY_IDENTITY_FORM },
    proc: 0,
    processingError: null,
  }
}
