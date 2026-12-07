import { useCallback, useEffect, useRef, useState } from 'react'
import { apiClient, setAuthToken, type VerificationSession } from '@/services/apiClient'
import { authService, isTokenExpired, type GoogleAccount } from '@/services/authService'
import {
  buildLogRecord,
  buildReceivedList,
  buildResultRows,
  buildWithheldList,
  disclosurePercent,
  revealedClaims,
} from './derived'
import { DetailModal } from './components/DetailModal'
import { tryStorage } from '@/lib/storage'
import { PortalShell } from '@/components/PortalShell'
import { Button, Notice } from '@/components/primitives'
import { Activity } from './screens/Activity'
import { CreateWizard } from './screens/CreateWizard'
import { Dashboard } from './screens/Dashboard'
import { LiveSession } from './screens/LiveSession'
import { Result } from './screens/Result'
import { Settings } from './screens/Settings'
import { Templates } from './screens/Templates'
import { VerifierLogin } from './screens/VerifierLogin'
import {
  createInitialVerifierState,
  type Template,
  type View,
  type VerifierState,
} from './types'

const AUTH_STORAGE_KEY = 'verifier-auth'

export function VerifierApp() {
  const [state, setState] = useState<VerifierState>(createInitialVerifierState)
  const stateRef = useRef(state)
  stateRef.current = state

  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const creatingRef = useRef(false)

  const expiryInterval = useRef<number | null>(null)

  const clearTimers = useCallback(() => {
    if (expiryInterval.current !== null) {
      clearInterval(expiryInterval.current)
      expiryInterval.current = null
    }
  }, [])

  useEffect(() => clearTimers, [clearTimers])

  useEffect(() => {
    try {
      const stored = localStorage.getItem(AUTH_STORAGE_KEY)
      if (!stored) return
      const { email, orgName, token, user } = JSON.parse(stored) as {
        email: string
        orgName: string
        token: string
        user?: string
      }
      if (isTokenExpired(token)) {
        localStorage.removeItem(AUTH_STORAGE_KEY)
        return
      }
      setAuthToken(token)
      setState((s) => ({ ...s, authed: true, orgEmail: email, orgName, orgUser: user ?? '' }))
    } catch {
      tryStorage(() => localStorage.removeItem(AUTH_STORAGE_KEY))
    }
  }, [])

  useEffect(() => {
    if (!state.authed) return
    let cancelled = false
    const load = () => {
      apiClient
        .activeSchema()
        .then((schema) => {
          if (!cancelled) setState((s) => ({ ...s, schema, schemaError: null }))
        })
        .catch((err: unknown) => {
          if (cancelled) return
          const message = err instanceof Error ? err.message : 'Không đọc được schema từ registry'
          setState((s) => ({ ...s, schemaError: message }))
        })
    }
    load()
    const timer = window.setInterval(load, 30_000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [state.authed])

  useEffect(() => {
    if (!state.authed) return
    let cancelled = false
    const load = async () => {
      try {
        const sessions = await apiClient.listRequests()
        if (!cancelled) setState((s) => ({ ...s, log: sessions.map(buildLogRecord) }))
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Không tải được lịch sử')
      }
    }
    void load()
    const timer = window.setInterval(load, 5000)
    return () => { cancelled = true; window.clearInterval(timer) }
  }, [state.authed, state.orgEmail, state.sessionId, state.requestPending])

  const login = useCallback((account: GoogleAccount) => {
    setAuthToken(account.token)
    setState((s) => ({ ...s, loginBusy: true, loginError: null }))
    apiClient
      .verifierLogin()
      .then((result) => {
        if (!result.authorized || !result.org_name) {
          setAuthToken(null)
          setState((s) => ({
            ...s,
            loginBusy: false,
            loginError: `${result.email} không thuộc tổ chức verifier nào đã đăng ký với issuer.`,
          }))
          return
        }
        tryStorage(() =>
          localStorage.setItem(
            AUTH_STORAGE_KEY,
            JSON.stringify({
              email: result.email,
              orgName: result.org_name,
              token: account.token,
              user: account.name,
            }),
          ),
        )
        setState((s) => ({
          ...s,
          authed: true,
          orgEmail: result.email,
          orgName: result.org_name!,
          orgUser: account.name,
          loginBusy: false,
        }))
      })
      .catch((err: unknown) => {
        setAuthToken(null)
        const message = err instanceof Error ? err.message : 'Không kết nối được máy chủ. Thử lại.'
        setState((s) => ({ ...s, loginBusy: false, loginError: message }))
      })
  }, [])

  const logout = useCallback(() => {
    clearTimers()
    authService.signOut()
    setAuthToken(null)
    tryStorage(() => localStorage.removeItem(AUTH_STORAGE_KEY))
    setState(createInitialVerifierState())
  }, [clearTimers])

  const startExpiry = useCallback(() => {
    if (expiryInterval.current !== null) clearInterval(expiryInterval.current)
    expiryInterval.current = window.setInterval(() => {
      setState((s) => ({ ...s, expiry: Math.max(0, s.expiry - 1) }))
    }, 1000)
  }, [])

  const restart = useCallback(() => {
    clearTimers()
    setState((s) => ({
      ...createInitialVerifierState(),
      authed: s.authed,
      orgEmail: s.orgEmail,
      orgName: s.orgName,
      orgUser: s.orgUser,
      log: s.log,
      schema: s.schema,
      schemaError: s.schemaError,
    }))
    setError(null)
  }, [clearTimers])

  const navigate = useCallback((view: View) => {
    setState((s) => {
      if (view === 'create') return { ...s, view: s.requestPending ? 'live' : 'create' }
      return { ...s, view }
    })
  }, [])

  const startCreate = useCallback(() => {
    clearTimers()
    setError(null)
    setState((s) => ({ ...s, view: 'create', wizard: 1, result: null, requestPending: false }))
  }, [clearTimers])

  const onName = useCallback((value: string) => setState((s) => ({ ...s, name: value })), [])
  const onDesc = useCallback((value: string) => setState((s) => ({ ...s, desc: value })), [])
  const onPurpose = useCallback((value: string) => setState((s) => ({ ...s, purpose: value })), [])

  const toggleReveal = useCallback((key: string) => {
    setState((s) => key === 'dob' && s.ageOn ? s : ({ ...s, reveal: { ...s.reveal, [key]: !s.reveal[key] } }))
  }, [])
  const selectW3c = useCallback((enabled: boolean) => {
    setState((s) => enabled
      ? { ...s, format: 'w3c-vc', reveal: { name: true }, ageOn: false, conds: { credValid: true } }
      : { ...s, format: 'anoncreds' })
  }, [])
  const toggleCond = useCallback((key: string) => {
    setState((s) => ({ ...s, conds: { ...s.conds, [key]: !s.conds[key] } }))
  }, [])
  const toggleAge = useCallback(() => setState((s) => s.ageOn
    ? { ...s, ageOn: false }
    : { ...s, ageOn: true, reveal: { ...s.reveal, dob: false } }), [])
  const ageMinus = useCallback(() => setState((s) => ({ ...s, age: Math.max(13, s.age - 1) })), [])
  const agePlus = useCallback(() => setState((s) => ({ ...s, age: Math.min(99, s.age + 1) })), [])

  const wizBack = useCallback(() => {
    setState((s) => (s.wizard === 1 ? { ...s, view: 'dashboard' } : { ...s, wizard: s.wizard - 1 }))
  }, [])

  const wizNext = useCallback(async () => {
    const current = stateRef.current
    if (current.wizard < 5) {
      setState((s) => ({ ...s, wizard: s.wizard + 1 }))
      return
    }
    if (creatingRef.current) return
    creatingRef.current = true
    setCreating(true)
    setError(null)
    try {
      const claims = revealedClaims(current)
      const session = await apiClient.createRequest({
        name: current.name,
        purpose: current.purpose || current.desc,
        format: current.format,
        revealed_attrs: claims.map((c) => c.key),
        conditions: [...Object.keys(current.conds).filter((k) => current.conds[k]), ...(current.ageOn ? ['age'] : [])],
        minimum_age: current.ageOn ? current.age : undefined,
      })
      clearTimers()
      setState((s) => ({ ...s, sessionId: session.id, view: 'live', result: null, requestPending: true, log: [buildLogRecord(session), ...s.log], expiry: Math.max(0, Math.ceil(session.expires_at - Date.now() / 1000)) }))
      startExpiry()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tạo được yêu cầu')
    } finally {
      creatingRef.current = false
      setCreating(false)
    }
  }, [clearTimers, startExpiry])

  useEffect(() => {
    if (!state.requestPending) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>
    const poll = async () => {
      try {
        const session = await apiClient.getRequest(state.sessionId)
        if (cancelled) return
        if (session.status !== 'pending') {
          clearTimers()
          setState((s) => {
            const result = session.result ?? { verified: false, revealed: {} }
            const next = { ...s, result, requestPending: false }
            return { ...next, view: 'result', log: [buildLogRecord(session), ...s.log.filter((entry) => entry.id !== session.id)] }
          })
          if (session.status === 'expired') setError('Phiên xác minh đã hết hạn. Hãy tạo yêu cầu mới.')
          return
        }
        setState((s) => ({ ...s, expiry: Math.max(0, Math.ceil(session.expires_at - Date.now() / 1000)) }))
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Không tải được phiên')
      }
      if (!cancelled) timer = setTimeout(poll, 1000)
    }
    void poll()
    return () => { cancelled = true; clearTimeout(timer) }
  }, [state.requestPending, state.sessionId, clearTimers])

  const applyTemplate = useCallback((t: Template) => {
    const supported = stateRef.current.schema.conditions ?? ['credValid']
    if (t.format !== 'w3c-vc' && ((t.ageOn && !supported.includes('age')) ||
        Object.keys(t.conds).some((key) => t.conds[key] && !supported.includes(key)))) {
      setError('Schema hiện tại chưa hỗ trợ điều kiện của mẫu này.')
      return
    }
    clearTimers()
    setError(null)
    setState((s) => ({
      ...s,
      view: 'create',
      wizard: 5,
      format: t.format ?? 'anoncreds',
      name: t.name,
      desc: t.desc,
      purpose: t.purpose,
      reveal: t.reveal,
      ageOn: t.ageOn,
      age: t.age,
      conds: t.conds,
      result: null,
      requestPending: false,
    }))
  }, [clearTimers])

  const openDetail = useCallback(async (entry: VerifierState['log'][number]) => {
    if (entry.result !== 'Pending') {
      setState((s) => ({ ...s, detail: entry }))
      return
    }
    const email = stateRef.current.orgEmail
    try {
      const session: VerificationSession = await apiClient.getRequest(entry.id)
      if (!stateRef.current.authed || stateRef.current.orgEmail !== email) return
      if (session.status !== 'pending') {
        setState((s) => ({ ...s, detail: buildLogRecord(session),
          log: s.log.map((row) => row.id === session.id ? buildLogRecord(session) : row) }))
        return
      }
      clearTimers()
      setState((s) => ({ ...s, view: 'live', sessionId: session.id, name: session.name,
        purpose: session.purpose, desc: '', format: session.format ?? 'anoncreds',
        ageOn: session.minimum_age !== undefined, age: session.minimum_age ?? s.age,
        reveal: Object.fromEntries(session.revealed_attrs.map((key) => [key, true])),
        conds: Object.fromEntries(session.conditions.filter((key) => key !== 'age').map((key) => [key, true])),
        requestPending: true, result: null, detail: null,
        expiry: Math.max(0, Math.ceil(session.expires_at - Date.now() / 1000)) }))
      startExpiry()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không mở được yêu cầu')
    }
  }, [clearTimers, startExpiry])
  const closeDetail = useCallback(() => setState((s) => ({ ...s, detail: null })), [])

  const activeCount = state.log.filter((r) => r.result === 'Pending').length
  const completedCount = state.log.filter((r) => r.result === 'Verified').length
  const finishedCount = state.log.filter((r) => r.result !== 'Pending').length
  const successRate = finishedCount ? Math.round((completedCount / finishedCount) * 100) : 0

  if (!state.authed) {
    return <VerifierLogin busy={state.loginBusy} error={state.loginError} onSubmit={login} />
  }

  const navItems = (
    [
      ['dashboard', 'Tổng quan'],
      ['create', 'Tạo yêu cầu'],
      ['templates', 'Mẫu yêu cầu'],
      ['activity', 'Lịch sử'],
      ['settings', 'Cài đặt'],
    ] as Array<[View, string]>
  ).map(([key, label]) => ({
    key,
    label,
    active: state.view === key || (key === 'create' && (state.view === 'live' || state.view === 'result')),
    count: key === 'create' && state.requestPending ? 1 : undefined,
    onClick: () => navigate(key),
  }))

  return (
    <>
      <PortalShell
        role="Verifier"
        subtitle={state.orgName}
        nav={navItems}
        footer={
          <div className="text-[13px]">
            <div className="font-medium truncate">{state.orgUser || state.orgEmail.split('@')[0]}</div>
            <div className="text-ink-3 truncate">{state.orgEmail}</div>
            <div className="flex gap-4 mt-3">
              <Button variant="ghost" size="sm" className="!px-0" onClick={restart}>
                Hủy phiên đang mở
              </Button>
              <Button variant="ghost" size="sm" className="!px-0" onClick={logout}>
                Đăng xuất
              </Button>
            </div>
          </div>
        }
      >
        {error && (
          <Notice className="mb-6" onDismiss={() => setError(null)}>
            {error}
          </Notice>
        )}
        {creating && (
          <Notice tone="info" className="mb-6">
            Đang tạo phiên xác minh…
          </Notice>
        )}
        {state.view === 'dashboard' && (
          <Dashboard
            activeCount={activeCount}
            completedCount={completedCount}
            successRate={successRate}
            log={state.log}
            onCreateRequest={startCreate}
            onViewAllActivity={() => navigate('activity')}
            onOpenDetail={openDetail}
          />
        )}
        {state.view === 'templates' && <Templates onUse={applyTemplate} />}
        {state.view === 'activity' && <Activity log={state.log} onOpenDetail={openDetail} />}
        {state.view === 'settings' && <Settings orgName={state.orgName} orgEmail={state.orgEmail} schema={state.schema} />}
        {state.view === 'create' && (
          <CreateWizard
            state={state}
            onName={onName}
            onDesc={onDesc}
            onPurpose={onPurpose}
            onToggleReveal={toggleReveal}
            onUseW3c={selectW3c}
            onToggleAge={toggleAge}
            onAgeMinus={ageMinus}
            onAgePlus={agePlus}
            onToggleCond={toggleCond}
            onBack={wizBack}
            onNext={wizNext}
          />
        )}
        {state.view === 'live' && (
          <LiveSession
            name={state.name}
            verificationUrl={`${window.location.origin}/present/${state.sessionId}`}
            requestId={state.sessionId}
            expirySeconds={state.expiry}
          />
        )}
        {state.view === 'result' && (
          <Result
            verified={state.result?.verified === true}
            format={state.format}
            name={state.name}
            requestId={state.sessionId}
            resultRows={buildResultRows(state)}
            receivedList={buildReceivedList(state)}
            withheldList={buildWithheldList(state)}
            disclosurePct={disclosurePercent(state)}
            onBackToDashboard={() => navigate('dashboard')}
            onNewRequest={startCreate}
          />
        )}
      </PortalShell>

      {state.detail && <DetailModal entry={state.detail} onClose={closeDetail} />}
    </>
  )
}
