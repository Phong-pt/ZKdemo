import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Brand } from '@/components/Brand'
import { PageTitle, PortalShell } from '@/components/PortalShell'
import { Button, Card, Field, Notice } from '@/components/primitives'
import { cn } from '@/lib/cn'
import { addressUrl, txUrl } from '@/lib/explorer'
import { rpcCall } from '@/services/rpc'

type Checks = {
  database: boolean
  not_issued: boolean
  nonce: boolean
  checked_at: number
}
type TimelineEvent = { type: string; at: number }
type Request = {
  id: string
  email: string
  wallet_id: string
  status: string
  created_at: number
  expires_at: number
  attributes: Record<string, string>
  checks: Checks | null
  reason: string | null
  revocable?: boolean
  revoked_at?: number | null
  events?: TimelineEvent[]
  database: {
    found: boolean
    already_issued: boolean
    previously_revoked?: boolean
    other_wallet?: boolean
    matches: boolean
    fields: { name: string; submitted: string; stored: string | null; matches: boolean }[]
  }
}
type EvidenceEntry = { id: string; hash?: string; block?: number; tx?: string | null; timestamp?: number }
type Registry = {
  mode: 'local' | 'chain'
  state: string
  busy: boolean
  can_publish: boolean
  address: string | null
  issuer_address: string | null
  issuer_id: string
  schema_id: string
  cred_def_id: string
  revocation_id: string | null
  schema_fingerprint: string
  attributes: string[]
  error: string | null
  network: {
    name: string
    chain_id: number
    rpc_reachable: boolean
    block_number: number | null
    explorer_url: string | null
    error: string | null
  } | null
  evidence: {
    source: string
    read_at_block: number | null
    publisher: string | null
    issuer_binding: string
    schema: EvidenceEntry
    credential_definition: EvidenceEntry
    revocation_registry: EvidenceEntry | null
    status_list: (EvidenceEntry & { sync: string }) | null
  } | null
  log: Array<{ kind: string; detail?: string; hash: string | null; block?: number; gas?: number; state: string; error?: string; at: number }>
}

const STATUS: Record<string, [string, string]> = {
  pending: ['Chờ xét duyệt', 'text-blue'],
  signed: ['Đã ký, chờ ví nhận', 'text-blue'],
  issued: ['Đã vào ví', 'text-green'],
  revoked: ['Đã thu hồi', 'text-seal'],
  rejected: ['Từ chối', 'text-seal'],
  cancelled: ['Ví đã hủy', 'text-ink-4'],
  expired: ['Hết hạn', 'text-ink-4'],
  local: ['Registry cục bộ', 'text-ink-3'],
  not_published: ['Chưa công bố', 'text-amber'],
  publishing: ['Đang gửi giao dịch', 'text-blue'],
  published: ['Đã xác nhận trên chain', 'text-green'],
  error: ['Lỗi registry', 'text-seal'],
  confirmed: ['Đã xác nhận', 'text-green'],
  failed: ['Thất bại', 'text-seal'],
}

const EVENT_LABEL: Record<string, string> = {
  offer: 'Issuer gửi credential offer',
  request: 'Ví gửi credential request',
  inspected: 'Issuer kiểm tra hồ sơ',
  signed: 'Issuer ký credential',
  credential_stored: 'Ví lưu credential',
  rejected: 'Issuer từ chối',
  cancelled: 'Ví hủy yêu cầu',
  revoked: 'Issuer thu hồi',
}

const FIELD_LABEL: Record<string, string> = {
  cccd: 'Số định danh',
  name: 'Họ và tên',
  dob: 'Ngày sinh',
  sex: 'Giới tính',
  nationality: 'Quốc tịch',
  origin: 'Quê quán',
  residence: 'Nơi thường trú',
  expiry: 'Có giá trị đến',
}

const CHECKS: Array<[keyof Omit<Checks, 'checked_at'>, string]> = [
  ['database', 'Khớp hồ sơ gốc'],
  ['not_issued', 'Số định danh được cấp cho ví này'],
  ['nonce', 'Phiên offer và request hợp lệ'],
]

const time = (seconds: number) =>
  new Date(seconds * 1000).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'medium' })

function displayStatus(item: Request) {
  return item.revoked_at ? 'revoked' : item.status
}

function Status({ status, className }: { status: string; className?: string }) {
  const [label, tone] = STATUS[status] ?? [status, 'text-ink-3']
  return <span className={cn('text-[13px] font-medium whitespace-nowrap', tone, className)}>{label}</span>
}

function Hex({ value, href }: { value: string; href?: string | null }) {
  return href ? (
    <a href={href} target="_blank" rel="noreferrer" className="link data text-[12px] break-all">
      {value}
    </a>
  ) : (
    <span className="data text-[12px] break-all">{value}</span>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid sm:grid-cols-[200px_minmax(0,1fr)] gap-1 py-2.5 border-t border-line-2 text-[14px]">
      <dt className="text-ink-3">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  )
}

function RegistryView({ registry, publish, busy }: { registry: Registry | null; publish: () => void; busy: boolean }) {
  if (!registry) return <p className="text-ink-3">Đang đọc registry…</p>
  const base = registry.network?.explorer_url ?? undefined
  const link = (kind: 'tx' | 'address', value?: string | null) =>
    registry.mode === 'chain' && value ? (kind === 'tx' ? txUrl(value, base) : addressUrl(value, base)) : null
  const evidence = registry.evidence

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <div className="flex justify-between items-start gap-4 flex-wrap">
          <div>
            <h2 className="text-[18px] font-semibold">Schema căn cước công dân</h2>
            <p className="text-[14px] text-ink-3 mt-0.5">
              {registry.mode === 'chain' && registry.network
                ? `${registry.network.name}, chain ID ${registry.network.chain_id}${registry.network.block_number ? `, block ${registry.network.block_number}` : ''}`
                : 'Lưu trong NX Cred, chưa nối blockchain.'}
            </p>
          </div>
          <Status status={registry.state} />
        </div>
        <div className="flex flex-wrap gap-1.5 mt-5">
          {registry.attributes.map((a) => (
            <span key={a} className="data text-[12px] rounded-[4px] bg-bg-sunken border border-line-2 px-2 py-0.5">
              {a}
            </span>
          ))}
        </div>
        <dl className="mt-5">
          <Row label="Issuer ID">
            <Hex value={registry.issuer_id} />
          </Row>
          <Row label="Schema ID">
            <Hex value={registry.schema_id} />
          </Row>
          <Row label="Credential definition">
            <Hex value={registry.cred_def_id} />
          </Row>
          {registry.revocation_id && (
            <Row label="Revocation registry">
              <Hex value={registry.revocation_id} />
            </Row>
          )}
          <Row label="Fingerprint schema">
            <Hex value={registry.schema_fingerprint} />
          </Row>
          {registry.address && (
            <Row label="Hợp đồng registry">
              <Hex value={registry.address} href={link('address', registry.address)} />
            </Row>
          )}
          {registry.issuer_address && (
            <Row label="Ví công bố">
              <Hex value={registry.issuer_address} href={link('address', registry.issuer_address)} />
            </Row>
          )}
        </dl>
        {registry.error && <Notice className="mt-5">{registry.error}</Notice>}
        {registry.mode === 'chain' && registry.can_publish && (
          <Button onClick={publish} disabled={busy || registry.busy} className="mt-6">
            {registry.busy ? 'Đang chờ mạng xác nhận…' : registry.state === 'published' ? 'Kiểm tra lại bản công bố' : 'Công bố lên registry'}
          </Button>
        )}
      </Card>

      {evidence && (
        <Card>
          <h2 className="text-[18px] font-semibold">Bản đọc lại từ registry</h2>
          <p className="text-[14px] text-ink-3 mt-0.5">
            Holder và Verifier dùng đúng các giá trị này.
            {evidence.read_at_block ? ` Đọc tại block ${evidence.read_at_block}.` : ''}
          </p>
          <dl className="mt-4">
            {(
              [
                ['Schema', evidence.schema],
                ['Credential definition', evidence.credential_definition],
                ['Revocation registry', evidence.revocation_registry],
                ['Status list', evidence.status_list],
              ] as Array<[string, EvidenceEntry | null]>
            )
              .filter((entry): entry is [string, EvidenceEntry] => entry[1] !== null)
              .map(([label, entry]) => (
                <Row key={label} label={label}>
                  <div className="flex flex-col gap-0.5">
                    {entry.hash ? (
                      <Hex value={entry.hash} />
                    ) : entry.timestamp ? (
                      <span>Cập nhật lúc {time(entry.timestamp)}</span>
                    ) : (
                      <Hex value={entry.id} />
                    )}
                    {(entry.block || entry.tx) && (
                      <span className="text-[13px] text-ink-3">
                        {entry.block ? `Block ${entry.block}` : ''}
                        {entry.tx && (
                          <>
                            {entry.block ? ', ' : ''}
                            <a className="link" href={link('tx', entry.tx) ?? undefined} target="_blank" rel="noreferrer">
                              xem giao dịch
                            </a>
                          </>
                        )}
                      </span>
                    )}
                  </div>
                </Row>
              ))}
            {evidence.status_list && (
              <Row label="Đồng bộ thu hồi">
                {evidence.status_list.sync === 'in-sync' ? (
                  <span className="text-green">Khớp với Issuer</span>
                ) : (
                  <span className="text-amber">{evidence.status_list.sync}</span>
                )}
              </Row>
            )}
          </dl>
        </Card>
      )}

      {registry.log.length > 0 && (
        <Card>
          <h2 className="text-[18px] font-semibold">Giao dịch đã gửi</h2>
          <ul className="mt-3">
            {registry.log.map((tx, i) => (
              <li key={`${tx.hash}-${i}`} className="py-3 border-t border-line-2">
                <div className="flex justify-between gap-4">
                  <span className="text-[14px] font-medium">{tx.detail || tx.kind}</span>
                  <Status status={tx.state} />
                </div>
                {tx.hash && <Hex value={tx.hash} href={link('tx', tx.hash)} />}
                <div className="text-[13px] text-ink-3">
                  {time(tx.at)}
                  {tx.block ? `, block ${tx.block}` : ''}
                  {tx.gas ? `, gas ${tx.gas}` : ''}
                </div>
                {tx.error && <div className="text-[13px] text-seal mt-1">{tx.error}</div>}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}

function RequestDetail({
  item,
  busy,
  act,
}: {
  item: Request
  busy: boolean
  act: (method: string, input?: object) => Promise<void>
}) {
  const [reason, setReason] = useState('')
  const status = displayStatus(item)

  return (
    <div className="flex flex-col gap-6 min-w-0">
      <Card>
        <div className="flex justify-between gap-4 items-start flex-wrap">
          <div className="min-w-0">
            <h2 className="text-[22px] font-semibold tracking-[-0.02em]">{item.attributes.name}</h2>
            <div className="text-[14px] text-ink-3 mt-0.5 truncate">
              {item.email}, gửi lúc {time(item.created_at)}
            </div>
          </div>
          <Status status={status} className="text-[14px]" />
        </div>

        <h3 className="text-[15px] font-semibold mt-7">Đối chiếu với hồ sơ gốc</h3>
        <p className="text-[13px] mt-0.5">
          {item.database.found ? (
            <span className="text-ink-3">Tìm thấy hồ sơ theo số định danh.</span>
          ) : (
            <span className="text-seal">Không có hồ sơ nào mang số định danh này.</span>
          )}
          {item.database.already_issued && item.status === 'pending' && (
            <span className="text-seal">
              {item.database.other_wallet ? ' Số này đã được cấp cho một ví khác.' : ' Số này đang có thẻ còn hiệu lực.'}
            </span>
          )}
          {item.database.previously_revoked && item.status === 'pending' && (
            <span className="text-blue"> Cấp lại: thẻ trước của số này đã bị thu hồi.</span>
          )}
        </p>
        <div className="overflow-x-auto mt-3">
          <table className="w-full text-[14px] text-left border-collapse min-w-[520px]">
            <thead>
              <tr className="text-[13px] text-ink-3 border-b border-line">
                <th className="font-medium py-2 pr-3">Trường</th>
                <th className="font-medium py-2 pr-3">Ví gửi</th>
                <th className="font-medium py-2">Hồ sơ gốc</th>
              </tr>
            </thead>
            <tbody>
              {item.database.fields.map((f) => (
                <tr key={f.name} className="border-b border-line-2">
                  <td className="py-2.5 pr-3 text-ink-3 whitespace-nowrap">{FIELD_LABEL[f.name] ?? f.name}</td>
                  <td className={cn('py-2.5 pr-3', f.name === 'cccd' && 'data')}>{f.submitted}</td>
                  <td className={cn('py-2.5', f.matches ? 'text-ink' : 'text-seal font-medium', f.name === 'cccd' && 'data')}>
                    {f.stored ?? 'Không có'}
                    <span className={cn('ml-2', f.matches ? 'text-green' : 'text-seal')} aria-label={f.matches ? 'khớp' : 'không khớp'}>
                      {f.matches ? '✓' : '≠'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <h3 className="text-[15px] font-semibold">Quyết định</h3>
        {item.checks ? (
          <ul className="mt-3 grid sm:grid-cols-3 gap-2">
            {CHECKS.map(([key, label]) => (
              <li
                key={key}
                className={cn(
                  'text-[14px] rounded-[var(--radius-ctl)] px-3 py-2 border',
                  item.checks?.[key] ? 'border-green-line bg-green-bg text-green' : 'border-seal/25 bg-seal-bg text-seal',
                )}
              >
                {item.checks?.[key] ? '✓' : '×'} {label}
              </li>
            ))}
          </ul>
        ) : (
          item.status === 'pending' && <p className="text-[14px] text-ink-3 mt-1">Chạy kiểm tra trước khi ký.</p>
        )}

        {item.status === 'pending' && (
          <>
            <div className="flex flex-wrap gap-3 mt-5">
              <Button variant="secondary" disabled={busy} onClick={() => void act('issuer.inspect', { id: item.id })}>
                Kiểm tra hồ sơ
              </Button>
              <Button disabled={busy} onClick={() => void act('issuer.approve', { id: item.id })}>
                {busy ? 'Đang xử lý…' : 'Duyệt và ký credential'}
              </Button>
            </div>
            <form
              className="mt-6 pt-5 border-t border-line-2 grid sm:grid-cols-[minmax(0,1fr)_auto] gap-3 items-end"
              onSubmit={(e) => {
                e.preventDefault()
                void act('issuer.reject', { id: item.id, reason: reason || 'Issuer từ chối hồ sơ' })
              }}
            >
              <Field label="Lý do từ chối" hint="(không bắt buộc)">
                <input value={reason} onChange={(e) => setReason(e.target.value)} className="field" placeholder="Thông tin không khớp hồ sơ gốc" />
              </Field>
              <Button type="submit" variant="danger" disabled={busy}>
                Từ chối hồ sơ
              </Button>
            </form>
          </>
        )}

        {item.status !== 'pending' && (
          <p className="text-[14px] text-ink-3 mt-3">
            {item.revoked_at
              ? `Đã thu hồi lúc ${time(item.revoked_at)}. Các lần trình mới từ thẻ này sẽ bị từ chối.`
              : item.status === 'issued'
                ? 'Credential đã nằm trong ví người nhận.'
                : item.status === 'signed'
                  ? 'Đã ký. Đang chờ ví nhận credential.'
                  : item.reason || 'Yêu cầu đã hết hạn. Người dùng cần gửi lại hồ sơ.'}
          </p>
        )}
        {!item.revoked_at && item.status === 'issued' && item.revocable && (
          <Button
            variant="danger"
            disabled={busy}
            className="mt-4"
            onClick={() => {
              if (window.confirm(`Thu hồi thẻ của ${item.attributes.name}? Không hoàn tác được.`)) void act('issuer.revoke', { id: item.id })
            }}
          >
            Thu hồi thẻ
          </Button>
        )}
      </Card>

      {item.events && item.events.length > 0 && (
        <Card>
          <h3 className="text-[15px] font-semibold">Nhật ký</h3>
          <ol className="mt-3">
            {item.events.map((event, i) => (
              <li key={`${event.type}-${i}`} className="flex justify-between gap-4 py-2 border-t border-line-2 text-[14px]">
                <span>{EVENT_LABEL[event.type] ?? event.type}</span>
                <span className="text-ink-3 tabular-nums whitespace-nowrap">{time(event.at)}</span>
              </li>
            ))}
          </ol>
        </Card>
      )}
    </div>
  )
}

function IssuerLogin({ onToken }: { onToken: (token: string) => void }) {
  const [entry, setEntry] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <div className="min-h-screen bg-bg-page text-ink flex flex-col items-center px-6 pt-6 pb-16">
      <div className="w-full max-w-[1120px]">
        <Brand role="Issuer" />
      </div>
      <Card className="w-full max-w-[420px] mt-16">
        <h1 className="text-[24px] font-semibold tracking-[-0.02em]">Đăng nhập cổng Issuer</h1>
        <p className="text-[14px] text-ink-3 mt-1.5">Xét hồ sơ, ký và thu hồi thẻ căn cước số.</p>
        <form
          className="mt-6"
          onSubmit={async (e) => {
            e.preventDefault()
            setBusy(true)
            setError('')
            try {
              await rpcCall('issuer.list', {}, { issuerToken: entry })
              sessionStorage.setItem('issuer-token', entry)
              onToken(entry)
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Không đăng nhập được')
            } finally {
              setBusy(false)
            }
          }}
        >
          <Field label="Mã truy cập">
            <input
              autoComplete="current-password"
              type="password"
              required
              value={entry}
              onChange={(e) => setEntry(e.target.value)}
              className="field"
            />
          </Field>
          {error && <Notice className="mt-4">{error}</Notice>}
          <Button type="submit" disabled={busy} className="w-full mt-5">
            {busy ? 'Đang kiểm tra…' : 'Vào cổng Issuer'}
          </Button>
        </form>
      </Card>
    </div>
  )
}

export function IssuerApp() {
  const [token, setToken] = useState(() => sessionStorage.getItem('issuer-token') || '')
  const [requests, setRequests] = useState<Request[]>([])
  const [registry, setRegistry] = useState<Registry | null>(null)
  const [selected, setSelected] = useState('')
  const [tab, setTab] = useState<'requests' | 'registry'>('requests')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const call = useCallback(<T,>(method: string, input?: object) => rpcCall<T>(method, input, { issuerToken: token }), [token])

  const refresh = useCallback(async () => {
    const [items, chain] = await Promise.all([call<Request[]>('issuer.list'), call<Registry>('issuer.registry')])
    setRequests(items)
    setRegistry(chain)
  }, [call])

  useEffect(() => {
    if (!token) return
    let active = true
    let timer: ReturnType<typeof setTimeout>
    async function poll() {
      try {
        await refresh()
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Mất kết nối máy chủ')
      }
      if (active) timer = setTimeout(poll, 2000)
    }
    void poll()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [token, refresh])

  const act = async (method: string, input?: object) => {
    setBusy(true)
    setError('')
    try {
      await call(method, input)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thực hiện được thao tác')
    } finally {
      setBusy(false)
    }
  }

  if (!token) return <IssuerLogin onToken={setToken} />

  const item = requests.find((r) => r.id === selected) || requests[0]
  const pending = requests.filter((r) => r.status === 'pending').length

  return (
    <PortalShell
      role="Issuer"
      nav={[
        { key: 'requests', label: 'Hồ sơ cấp thẻ', active: tab === 'requests', count: pending, onClick: () => setTab('requests') },
        { key: 'registry', label: 'Registry', active: tab === 'registry', onClick: () => setTab('registry') },
      ]}
      footer={
        <div className="flex flex-col items-start gap-2 text-[14px]">
          <a href="/" target="_blank" rel="noreferrer" className="text-ink-3 hover:text-ink">
            Mở ví
          </a>
          <a href="/verifier" target="_blank" rel="noreferrer" className="text-ink-3 hover:text-ink">
            Mở cổng Verifier
          </a>
          <button
            type="button"
            className="text-ink-3 hover:text-ink underline underline-offset-4 mt-2"
            onClick={() => {
              sessionStorage.removeItem('issuer-token')
              setToken('')
              setRequests([])
              setRegistry(null)
            }}
          >
            Đăng xuất
          </button>
        </div>
      }
    >
      {error && (
        <Notice className="mb-6" onDismiss={() => setError('')}>
          {error}
        </Notice>
      )}

      {tab === 'registry' ? (
        <>
          <PageTitle title="Registry" description="Schema và khóa công khai mà Holder và Verifier đọc để kiểm tra thẻ." />
          <RegistryView registry={registry} busy={busy} publish={() => void act('issuer.publish')} />
        </>
      ) : (
        <>
          <PageTitle title="Hồ sơ cấp thẻ" description="Ví gửi hồ sơ sau bước quét CCCD. Đối chiếu, rồi ký hoặc từ chối." />
          {requests.length === 0 ? (
            <Card sunken>
              <p className="text-[15px]">Chưa có hồ sơ nào.</p>
              <p className="text-[14px] text-ink-3 mt-1">
                Mở{' '}
                <a href="/" target="_blank" rel="noreferrer" className="link">
                  ví
                </a>
                , đăng nhập và xác minh căn cước để gửi hồ sơ tới đây.
              </p>
            </Card>
          ) : (
            <div className="grid xl:grid-cols-[280px_minmax(0,1fr)] gap-6 items-start">
              <ul className="panel divide-y divide-line-2 overflow-hidden" aria-label="Danh sách hồ sơ">
                {requests.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => setSelected(r.id)}
                      aria-current={r.id === item?.id ? 'true' : undefined}
                      className={cn(
                        'relative block w-full text-left px-4 py-3 transition-colors',
                        r.id === item?.id ? 'bg-bg-sunken' : 'hover:bg-bg-sunken',
                      )}
                    >
                      {r.id === item?.id && <span className="absolute left-0 top-3 bottom-3 w-[3px] rounded-full bg-seal" aria-hidden />}
                      <div className="flex justify-between gap-3">
                        <span className="font-medium text-[14px] truncate">{r.attributes.name}</span>
                        <Status status={displayStatus(r)} />
                      </div>
                      <div className="text-[13px] text-ink-3 truncate">{r.email}</div>
                    </button>
                  </li>
                ))}
              </ul>
              {item && <RequestDetail key={item.id} item={item} busy={busy} act={act} />}
            </div>
          )}
        </>
      )}
    </PortalShell>
  )
}
