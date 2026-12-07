import { useCallback, useEffect, useRef, useState } from 'react'
import { connectSession } from '@/lib/realtimeSession'
import { apiClient, setAuthToken, type IdentityAttributes } from '@/services/apiClient'
import { authService, isTokenExpired, type GoogleAccount } from '@/services/authService'
import { kycService, toVerifiedIdentity } from '@/services/kycService'
import { Notice } from '@/components/primitives'
import { walletService } from '@/services/walletService'
import { IdentityCardModal } from './components/IdentityCardModal'
import { Header } from './components/Header'
import { PasskeyModal } from './components/PasskeyModal'
import type { HandoffEvent } from './handoffProtocol'
import { GoogleModal } from './screens/GoogleModal'
import { Handoff } from './screens/Handoff'
import { InstallExtension } from './screens/InstallExtension'
import { KycDocPicker } from './screens/KycDocPicker'
import { KycReview } from './screens/KycReview'
import { Landing } from './screens/Landing'
import { PasskeySetup } from './screens/PasskeySetup'
import { PasswordSetup } from './screens/PasswordSetup'
import { Processing } from './screens/Processing'
import { SignedIn } from './screens/SignedIn'
import { Verified } from './screens/Verified'
import { WalletDashboard } from './screens/WalletDashboard'
import {
  createInitialWalletState,
  EMPTY_IDENTITY_FORM,
  type IdentityForm,
  type WalletState,
} from './types'

const SESSION_KEY = 'nxcred-wallet-session'
const SESSION_TTL_MS = 5 * 60 * 1000
const SESSION_HEARTBEAT_MS = 30 * 1000

function loadSession(): GoogleAccount | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const { account, savedAt } = JSON.parse(raw) as { account: GoogleAccount; savedAt: number }
    if (Date.now() - savedAt > SESSION_TTL_MS || isTokenExpired(account.token)) {
      localStorage.removeItem(SESSION_KEY)
      return null
    }
    return account
  } catch {
    return null
  }
}

function saveSession(account: GoogleAccount | null): void {
  try {
    if (account) localStorage.setItem(SESSION_KEY, JSON.stringify({ account, savedAt: Date.now() }))
    else localStorage.removeItem(SESSION_KEY)
  } catch {
    return
  }
}

export function WalletApp() {
  const [state, setState] = useState<WalletState>(createInitialWalletState)
  const stateRef = useRef(state)
  stateRef.current = state

  const requestId = useRef(0)
  const issuanceAbort = useRef<AbortController | null>(null)
  const timers = useRef<number[]>([])

  const after = useCallback((ms: number, fn: () => void) => {
    const id = window.setTimeout(fn, ms)
    timers.current.push(id)
  }, [])

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }, [])

  useEffect(() => () => { clearTimers(); issuanceAbort.current?.abort() }, [clearTimers])

  useEffect(() => {
    if (!state.account) return
    const timer = window.setInterval(
      () => saveSession(stateRef.current.account),
      SESSION_HEARTBEAT_MS,
    )
    return () => window.clearInterval(timer)
  }, [state.account])

  const startGoogle = useCallback(() => {
    setState((s) => ({ ...s, step: 'google' }))
  }, [])

  const onAccount = useCallback(
    (account: GoogleAccount) => {
      const id = ++requestId.current
      issuanceAbort.current?.abort()
      clearTimers()
      setAuthToken(account.token)
      saveSession(account)
      setState((s) => ({ ...s, step: 'signedin', account }))
      apiClient
        .me()
        .then((me) => {
          if (requestId.current !== id) return
          const identity = me.has_credential ? me.identity : null
          const next = !me.wallet_ready ? 'install' : me.has_passkey ? 'unlock' : 'wallet'
          after(1600, () =>
            setState((s) => ({
              ...s,
              step: next,
              hasPasskey: me.has_passkey,
              credentialRevoked: me.credential_revoked === true,
              loadError: null,
              verifiedIdentity: identity ? toVerifiedIdentity(identity) : null,
            })),
          )
        })
        .catch((err: unknown) => {
          if (requestId.current !== id) return
          const message = err instanceof Error ? err.message : 'Không kết nối được máy chủ'
          setState((s) => ({ ...s, loadError: message }))
        })
    },
    [after, clearTimers],
  )

  useEffect(() => {
    const stored = loadSession()
    if (stored) onAccount(stored)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const signOut = useCallback(() => {
    issuanceAbort.current?.abort()
    requestId.current += 1
    clearTimers()
    authService.signOut()
    setAuthToken(null)
    saveSession(null)
    setState(createInitialWalletState())
  }, [clearTimers])

  const installWallet = useCallback(() => {
    const id = ++requestId.current
    setState((s) => ({ ...s, install: 'busy', installPct: 0 }))
    walletService
      .installExtension((pct) => {
        if (requestId.current !== id) return
        setState((s) => ({ ...s, installPct: pct }))
      })
      .then(() => {
        if (requestId.current !== id) return
        after(700, () => setState((s) => ({ ...s, install: 'done' })))
        after(2000, () =>
          setState((s) => ({ ...s, step: s.account?.isGoogle ? 'passkey' : 'password' })),
        )
      })
  }, [after])

  const onPwChange = useCallback((value: string) => setState((s) => ({ ...s, pw: value })), [])
  const onPw2Change = useCallback((value: string) => setState((s) => ({ ...s, pw2: value })), [])

  const submitPassword = useCallback(() => {
    setState((s) => {
      if (s.pw.length >= 8 && s.pw === s.pw2) return { ...s, step: 'passkey', pw: '', pw2: '' }
      return s
    })
  }, [])

  const passkeyAbort = useRef<AbortController | null>(null)

  const createPasskey = useCallback(() => {
    const id = ++requestId.current
    const controller = new AbortController()
    passkeyAbort.current = controller
    setState((s) => ({ ...s, passkey: 'scanning', passkeyError: null }))
    walletService
      .createPasskey(controller.signal)
      .then(() => {
        if (requestId.current !== id) return
        setState((s) => ({ ...s, passkey: 'done' }))
      })
      .catch((err: unknown) => {
        if (requestId.current !== id) return
        const message = err instanceof Error ? err.message : 'Không tạo được passkey'
        setState((s) => ({ ...s, passkey: 'idle', passkeyError: message }))
      })
  }, [])

  const unlockWallet = useCallback(() => {
    const id = ++requestId.current
    const controller = new AbortController()
    passkeyAbort.current = controller
    setState((s) => ({ ...s, passkey: 'scanning', passkeyError: null }))
    walletService
      .unlockWithPasskey(controller.signal)
      .then(() => {
        if (requestId.current !== id) return
        setState((s) => ({ ...s, passkey: 'done' }))
      })
      .catch((err: unknown) => {
        if (requestId.current !== id) return
        const message = err instanceof Error ? err.message : 'Không mở được ví bằng passkey'
        setState((s) => ({ ...s, passkey: 'idle', passkeyError: message }))
      })
  }, [])

  const cancelPasskey = useCallback(() => {
    passkeyAbort.current?.abort()
  }, [])

  const finishPasskey = useCallback(async () => {
    const id = requestId.current
    try {
      const me = await apiClient.me()
      if (requestId.current !== id) return
      setState(s => ({...s, step: 'wallet', passkey: 'idle', hasPasskey: me.has_passkey, loadError: null,
        credentialRevoked: me.credential_revoked === true,
        verifiedIdentity: me.identity ? toVerifiedIdentity(me.identity) : null }))
    } catch (err) {
      if (requestId.current === id) setState(s => ({...s, passkey: 'idle', passkeyError: err instanceof Error ? err.message : 'Không đọc được ví'}))
    }
  }, [])

  const skipPasskey = useCallback(async () => {
    passkeyAbort.current?.abort()
    const id = requestId.current
    try {
      await apiClient.passkeySkip()
      if (requestId.current !== id) return
      setState((s) => ({ ...s, step: 'wallet', passkey: 'idle', hasPasskey: false, passkeyError: null }))
    } catch (err) {
      if (requestId.current !== id) return
      setState(s => ({...s, passkeyError: err instanceof Error ? err.message : 'Không thể tiếp tục'}))
    }
  }, [])

  const startKyc = useCallback(
    () =>
      setState((s) => ({
        ...s,
        step: 'kycdoc',
        handoffSessionId: crypto.randomUUID(),
        marks: 0,
        simulatingHandoff: false,
        handoffError: null,
        proc: 0,
        processingError: null,
      })),
    [],
  )
  const pickDocument = useCallback(() => setState((s) => ({ ...s, step: 'handoff' })), [])

  const rescan = useCallback(() => {
    setState((s) => ({
      ...s,
      step: 'handoff',
      handoffSessionId: crypto.randomUUID(),
      marks: 0,
      simulatingHandoff: false,
      handoffError: null,
    }))
  }, [])

  const simulateHandoff = useCallback(() => {
    const id = ++requestId.current
    setState((s) => ({ ...s, simulatingHandoff: true, handoffError: null }))
    apiClient
      .ekycDemoRecord()
      .then((record) => {
        if (requestId.current !== id) return
        setState((s) => ({ ...s, marks: 1 }))
        after(450, () => setState((s) => ({ ...s, marks: 2, identityForm: { ...record } })))
        after(900, () => setState((s) => ({ ...s, marks: 3 })))
        after(1350, () => setState((s) => ({ ...s, marks: 4 })))
        after(1800, () => setState((s) => ({ ...s, marks: 5 })))
        after(2500, () => setState((s) => ({ ...s, step: 'kycreview', simulatingHandoff: false })))
      })
      .catch((err: unknown) => {
        if (requestId.current !== id) return
        const message = err instanceof Error ? err.message : 'Không lấy được hồ sơ căn cước mẫu'
        setState((s) => ({ ...s, simulatingHandoff: false, handoffError: message }))
      })
  }, [after])

  useEffect(() => {
    if (state.step !== 'handoff') return
    const session = connectSession<HandoffEvent>(state.handoffSessionId, (event) => {
      if (event.type === 'connected') {
        setState((s) => ({ ...s, marks: Math.max(s.marks, 1) }))
      } else if (event.type === 'front-captured') {
        const scanned = event.fields
        setState((s) => ({ ...s, marks: 2, identityForm: { ...EMPTY_IDENTITY_FORM, ...scanned } }))
        if (scanned.cccd) {
          apiClient
            .ekycLookup(scanned.cccd)
            .then((extra) => {
              if (stateRef.current.handoffSessionId !== state.handoffSessionId || stateRef.current.identityForm.cccd !== scanned.cccd) return
              setState((s) => ({ ...s, identityForm: { ...s.identityForm, ...extra } }))
            })
            .catch(() => {})
        }
      } else if (event.type === 'back-captured') {
        setState((s) => ({ ...s, marks: 3 }))
      } else if (event.type === 'face-captured') {
        setState((s) => ({ ...s, marks: 4 }))
      } else if (event.type === 'done') {
        setState((s) => ({ ...s, marks: 5 }))
        after(700, () => setState((s) => ({ ...s, step: 'kycreview' })))
      }
    })
    return () => session.close()
  }, [state.step, state.handoffSessionId, after])

  const onIdentityFieldChange = useCallback((field: keyof IdentityForm, value: string) => {
    setState((s) => ({ ...s, identityForm: { ...s.identityForm, [field]: value } }))
  }, [])

  const startProcessing = useCallback((resumeIdentity?: IdentityAttributes) => {
    issuanceAbort.current?.abort()
    const controller = new AbortController()
    issuanceAbort.current = controller
    const id = ++requestId.current
    const identity: IdentityAttributes = resumeIdentity || { ...stateRef.current.identityForm }
    setState((s) => ({ ...s, step: 'processing', proc: 0, processingError: null }))
    kycService
      .runProcessing(identity, (step) => {
        if (requestId.current !== id) return
        setState((s) => ({ ...s, proc: step }))
      }, controller.signal)
      .then((verifiedIdentity) => {
        if (requestId.current !== id) return
        setState((s) => ({ ...s, step: 'verified', verifiedIdentity, credentialRevoked: false }))
      })
      .catch((err: unknown) => {
        if (requestId.current !== id) return
        const message = err instanceof Error ? err.message : 'Không thể kết nối tới backend'
        setState((s) => ({ ...s, proc: 0, processingError: message }))
      })
  }, [])

  useEffect(() => {
    if (state.step !== 'wallet' || !state.account || (state.verifiedIdentity && !state.credentialRevoked)) return
    let active = true
    apiClient.currentIssuance().then(request => {
      if (!active || !request) return
      setState(s => ({...s, identityForm: request.attributes}))
      startProcessing(request.attributes)
    }).catch(err => {
      if (active) setState(s => ({...s, loadError: err instanceof Error ? err.message : 'Không đọc được yêu cầu đang chờ'}))
    })
    return () => { active = false }
  }, [state.step, state.account, state.verifiedIdentity, state.credentialRevoked, startProcessing])

  const editIssuance = useCallback(async () => {
    issuanceAbort.current?.abort()
    requestId.current += 1
    try {
      const request = await apiClient.currentIssuance()
      if (request) await apiClient.cancelIssuance(request.id)
      setState(s => ({...s, step: 'kycreview', processingError: null}))
    } catch (err) {
      setState(s => ({...s, processingError: err instanceof Error ? err.message : 'Không thể hủy yêu cầu'}))
    }
  }, [])

  const toWallet = useCallback(() => setState((s) => ({ ...s, step: 'wallet' })), [])
  const openCard = useCallback(() => setState((s) => ({ ...s, cardOpen: true })), [])
  const closeCard = useCallback(() => setState((s) => ({ ...s, cardOpen: false })), [])

  return (
    <div className="min-h-screen bg-bg-page text-ink flex flex-col items-center px-6 max-sm:px-4 pt-6 pb-20">
      <Header accountEmail={state.account?.email} onSignOut={state.account ? signOut : undefined} />

      {state.step === 'landing' && <Landing onStartGoogle={startGoogle} />}

      {state.step === 'google' && <GoogleModal onAccount={onAccount} />}

      {state.step === 'signedin' && state.account && <SignedIn account={state.account} />}
      {state.step === 'signedin' && state.loadError && (
        <Notice className="w-full max-w-[420px] mt-4">
          Không đọc được ví của tài khoản này: {state.loadError}
          <div className="flex gap-4 mt-2">
            <button type="button" onClick={() => state.account && onAccount(state.account)} className="underline">
              Thử lại
            </button>
            <button type="button" onClick={signOut} className="underline">
              Đăng nhập lại
            </button>
          </div>
        </Notice>
      )}

      {state.step === 'install' && (
        <InstallExtension install={state.install} installPct={state.installPct} onInstall={installWallet} />
      )}

      {state.step === 'password' && (
        <PasswordSetup
          pw={state.pw}
          pw2={state.pw2}
          onPwChange={onPwChange}
          onPw2Change={onPw2Change}
          onSubmit={submitPassword}
        />
      )}

      {state.step === 'passkey' && <PasskeySetup onCreatePasskey={createPasskey} />}
      {state.step === 'unlock' && <PasskeySetup mode="unlock" onCreatePasskey={unlockWallet} />}
      {state.passkey !== 'idle' && (
        <PasskeyModal
          passkey={state.passkey}
          mode={state.step === 'unlock' ? 'unlock' : 'create'}
          onFinish={finishPasskey}
          onCancel={cancelPasskey}
        />
      )}
      {(state.step === 'passkey' || state.step === 'unlock') && state.passkeyError && (
        <Notice className="w-full max-w-[440px] mt-4">
          {state.passkeyError}
          {state.step === 'passkey' && (
            <button type="button" onClick={skipPasskey} className="block underline mt-2">
              Tiếp tục không dùng passkey
            </button>
          )}
        </Notice>
      )}

      {state.step === 'wallet' && state.account && (
        <WalletDashboard
          account={state.account}
          verifiedIdentity={state.verifiedIdentity}
          hasPasskey={state.hasPasskey}
          credentialRevoked={state.credentialRevoked}
          onStartKyc={startKyc}
          onOpenCard={openCard}
        />
      )}
      {state.step === 'wallet' && state.loadError && (
        <Notice className="w-full max-w-[1120px] mt-6">{state.loadError}. Đăng nhập lại để tiếp tục.</Notice>
      )}
      {state.step === 'wallet' && state.cardOpen && state.verifiedIdentity && (
        <IdentityCardModal identity={state.verifiedIdentity} hasPasskey={state.hasPasskey} onClose={closeCard} />
      )}

      {state.step === 'kycdoc' && <KycDocPicker onPickDocument={pickDocument} />}
      {state.step === 'handoff' && (
        <Handoff
          sessionId={state.handoffSessionId}
          marks={state.marks}
          simulating={state.simulatingHandoff}
          error={state.handoffError}
          onSimulate={simulateHandoff}
        />
      )}
      {state.step === 'kycreview' && (
        <KycReview
          form={state.identityForm}
          onChange={onIdentityFieldChange}
          onRetake={rescan}
          onSubmit={() => startProcessing()}
        />
      )}
      {state.step === 'processing' && (
        <Processing proc={state.proc} error={state.processingError} onRetry={() => startProcessing()} onEdit={editIssuance} />
      )}
      {state.step === 'verified' && <Verified identity={state.verifiedIdentity} onOpenWallet={toWallet} />}
    </div>
  )
}
