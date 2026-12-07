import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { AccountPicker } from '@/components/AccountPicker'
import { Brand } from '@/components/Brand'
import { Card, Notice } from '@/components/primitives'
import { claimsFor, conditionLabel, type PhoneState } from '@/apps/verifier/types'
import { apiClient, setAuthToken, type ActiveSchemaResponse, type VerificationSession } from '@/services/apiClient'
import { walletService } from '@/services/walletService'
import type { GoogleAccount } from '@/services/authService'
import { ConsentFlow, type RequestItem } from './components/ConsentFlow'

const DEMO_LABELS = ['nguoi-dung-a', 'nguoi-dung-b']
const GENERATING_TICK_MS = 420

export function PresentationApp() {
  const { sessionId = '' } = useParams()
  return <PresentationSession key={sessionId} sessionId={sessionId} />
}

function Shell({ children, email }: { children: ReactNode; email?: string }) {
  return (
    <main className="min-h-screen bg-bg-page text-ink px-4 py-6 flex flex-col items-center gap-6">
      <div className="w-full max-w-[460px] flex items-center justify-between gap-3">
        <Brand role="Ví" />
        {email && <span className="text-[13px] text-ink-3 truncate">{email}</span>}
      </div>
      {children}
    </main>
  )
}

function PresentationSession({ sessionId }: { sessionId: string }) {
  const [account, setAccount] = useState<GoogleAccount | null>(null)
  const [session, setSession] = useState<VerificationSession | null>(null)
  const [schema, setSchema] = useState<ActiveSchemaResponse | null>(null)
  const [phone, setPhone] = useState<Exclude<PhoneState, 'idle'>>('scan')
  const [selected, setSelected] = useState<Record<string, boolean>>({})
  const [gstep, setGstep] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const submitting = useRef(false)

  useEffect(() => {
    if (!account) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>
    const poll = async () => {
      try {
        const result = await apiClient.getRequest(sessionId)
        if (cancelled) return
        setSession(result)
        setSelected((current) =>
          Object.keys(current).length ? current : Object.fromEntries(result.revealed_attrs.map((key) => [key, true])),
        )
        setPhone((current) => (current === 'scan' ? (result.status === 'pending' ? 'request' : 'sent') : current))
        if (result.status !== 'pending') return
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Không tải được yêu cầu')
      }
      if (!cancelled) timer = setTimeout(poll, 1000)
    }
    void poll()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [sessionId, account])

  useEffect(() => {
    if (phone !== 'generating') return
    const timer = setInterval(() => setGstep((step) => Math.min(step + 1, 4)), GENERATING_TICK_MS)
    return () => clearInterval(timer)
  }, [phone])

  const signIn = useCallback((chosen: GoogleAccount) => {
    setAuthToken(chosen.token)
    setAccount(chosen)
  }, [])

  useEffect(() => {
    let cancelled = false
    apiClient
      .activeSchema()
      .then((result) => {
        if (!cancelled) setSchema(result)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  const requested = useMemo(() => new Set(session?.revealed_attrs ?? []), [session])
  const w3c = session?.format === 'w3c-vc'

  const claims = useMemo(
    () => claimsFor(w3c ? (session?.revealed_attrs ?? []) : (schema?.attributes ?? session?.revealed_attrs ?? [])),
    [schema, session, w3c],
  )

  const disclosure = claims.map((claim) => {
    const isRequested = requested.has(claim.key)
    return {
      key: claim.key,
      label: claim.label,
      requested: isRequested,
      on: isRequested && !!selected[claim.key],
      locked: !isRequested || w3c,
    }
  })

  const requestItems: RequestItem[] = [
    ...claims.filter((claim) => requested.has(claim.key)).map((claim) => ({ label: claim.label, kind: 'reveal' as const })),
    ...(session?.conditions ?? []).map((key) => ({
      label: conditionLabel(key, session?.minimum_age),
      kind: 'prove' as const,
    })),
  ]

  const respond = async (approve: boolean) => {
    if (!session || submitting.current) return
    submitting.current = true
    setError(null)
    setGstep(0)
    setPhone(approve ? 'generating' : 'sent')
    try {
      if (approve && (await apiClient.me()).wallet_locked) {
        await walletService.unlockWithPasskey()
      }
      const attrs = session.revealed_attrs.filter((key) => selected[key])
      const result = approve ? await apiClient.approveRequest(sessionId, attrs) : await apiClient.declineRequest(sessionId)
      setSession(result)
      setPhone('sent')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không gửi được phản hồi')
      setPhone('disclosure')
    } finally {
      submitting.current = false
    }
  }

  if (!account) {
    return (
      <Shell>
        <Card padding="md" className="w-full max-w-[460px]">
          <div className="eyebrow">Yêu cầu xác minh</div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] mt-1">Đăng nhập vào ví đang giữ thẻ</h1>
          <p className="text-[14px] text-ink-3 mt-1.5">Bên xác minh không biết bạn dùng tài khoản nào. Họ chỉ nhận bằng chứng.</p>
          <div className="mt-6">
            <AccountPicker demoLabels={DEMO_LABELS} onAccount={signIn} />
          </div>
        </Card>
      </Shell>
    )
  }

  return (
    <Shell email={account.email}>
      {error && <Notice className="w-full max-w-[460px]">{error}</Notice>}
      <ConsentFlow
        phone={phone}
        status={session?.status}
        requestId={sessionId}
        orgName={session?.org_name ?? 'Bên xác minh'}
        purposeText={session?.purpose ?? ''}
        format={session?.format ?? 'anoncreds'}
        requestItems={requestItems}
        disclosure={disclosure}
        gstep={gstep}
        onToggle={(key) => setSelected((s) => ({ ...s, [key]: !s[key] }))}
        onToDisclosure={() => setPhone('disclosure')}
        onApprove={() => void respond(true)}
        onDecline={() => void respond(false)}
        onDone={() => window.location.assign('/')}
      />
    </Shell>
  )
}
