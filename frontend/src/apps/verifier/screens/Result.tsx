import { Button, Card } from '@/components/primitives'
import { cn } from '@/lib/cn'
import type { ProofFormat } from '@/services/apiClient'

export interface ResultRow {
  label: string
  value: string | null
}

export interface ResultProps {
  verified: boolean
  format: ProofFormat
  name: string
  requestId: string
  resultRows: ResultRow[]
  receivedList: string[]
  withheldList: string[]
  disclosurePct: number
  onBackToDashboard: () => void
  onNewRequest: () => void
}

export function Result({
  verified,
  format,
  name,
  requestId,
  resultRows,
  receivedList,
  withheldList,
  disclosurePct,
  onBackToDashboard,
  onNewRequest,
}: ResultProps) {
  const revealed = resultRows.filter((row) => row.value !== null)
  const proven = receivedList.filter((label) => !revealed.some((row) => row.label === label))

  return (
    <div>
      <div className={cn('rounded-[var(--radius-panel)] border-2 px-7 py-6 max-sm:px-5', verified ? 'border-green bg-green-bg' : 'border-amber/50 bg-amber-bg')}>
        <div className="flex items-center gap-4">
          <span
            className={cn(
              'w-11 h-11 rounded-full flex-none flex items-center justify-center text-white text-[20px]',
              verified ? 'bg-green' : 'bg-amber',
            )}
            aria-hidden
          >
            {verified ? '✓' : '×'}
          </span>
          <div className="min-w-0">
            <h1 className={cn('text-[26px] font-semibold tracking-[-0.02em] leading-tight', verified ? 'text-green' : 'text-amber')}>
              {verified ? 'Đã xác minh' : 'Không xác minh được'}
            </h1>
            <p className="text-[14px] text-ink-2 mt-0.5">
              {verified
                ? `${name}. Chữ ký Issuer và bằng chứng của người dùng đều hợp lệ.`
                : `${name}. Người dùng đã từ chối, phiên hết hạn hoặc bằng chứng không hợp lệ.`}
            </p>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-6 mt-6 items-start">
        <Card>
          <h2 className="text-[18px] font-semibold">Dữ liệu nhận được</h2>
          {revealed.length === 0 ? (
            <p className="text-[14px] text-ink-3 mt-2">
              {verified ? 'Không trường nào được gửi. Bạn chỉ nhận kết quả của các điều kiện.' : 'Không có dữ liệu.'}
            </p>
          ) : (
            <dl className="mt-3">
              {revealed.map((row) => (
                <div key={row.label} className="grid sm:grid-cols-[180px_minmax(0,1fr)] gap-1 py-2.5 border-t border-line-2 text-[14px]">
                  <dt className="text-ink-3">{row.label}</dt>
                  <dd className="font-medium">{row.value}</dd>
                </div>
              ))}
            </dl>
          )}

          {verified && (
            <dl className="text-[14px]">
              <div className="grid sm:grid-cols-[180px_minmax(0,1fr)] gap-1 py-2.5 border-t border-line-2">
                <dt className="text-ink-3">Định dạng</dt>
                <dd>{format === 'w3c-vc' ? 'W3C VC 2.0, eddsa-jcs-2022' : 'AnonCreds, chữ ký CL'}</dd>
              </div>
              <div className="grid sm:grid-cols-[180px_minmax(0,1fr)] gap-1 py-2.5 border-t border-line-2">
                <dt className="text-ink-3">Issuer</dt>
                <dd className="text-green">NX Cred, có trong registry</dd>
              </div>
              <div className="grid sm:grid-cols-[180px_minmax(0,1fr)] gap-1 py-2.5 border-t border-line-2">
                <dt className="text-ink-3">Mã phiên</dt>
                <dd className="data text-[12px] break-all">{requestId}</dd>
              </div>
            </dl>
          )}
        </Card>

        <Card padding="md" sunken>
          <h2 className="text-[15px] font-semibold">Đã chứng minh</h2>
          {proven.length ? (
            <ul className="mt-2 flex flex-col gap-1.5 text-[14px]">
              {proven.map((label) => (
                <li key={label} className="flex gap-2">
                  <span className="text-green" aria-hidden>
                    ✓
                  </span>
                  {label}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[14px] text-ink-4 mt-2">Không có</p>
          )}
          <h2 className="text-[15px] font-semibold mt-6">Không nhận</h2>
          {withheldList.length ? (
            <ul className="mt-2 flex flex-col gap-1.5 text-[14px] text-ink-3">
              {withheldList.map((label) => (
                <li key={label}>{label}</li>
              ))}
            </ul>
          ) : (
            <p className="text-[14px] text-ink-4 mt-2">Không có</p>
          )}
          {format === 'anoncreds' && verified && (
            <p className="text-[13px] text-ink-3 mt-6 pt-4 border-t border-line">
              Nhận {disclosurePct}% số trường của thẻ.
            </p>
          )}
        </Card>
      </div>

      <div className="flex gap-3 flex-wrap mt-8">
        <Button onClick={onNewRequest}>Tạo yêu cầu mới</Button>
        <Button variant="secondary" onClick={onBackToDashboard}>
          Về tổng quan
        </Button>
      </div>
    </div>
  )
}
