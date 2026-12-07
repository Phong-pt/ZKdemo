import { Button, Card, StepList } from '@/components/primitives'
import { cn } from '@/lib/cn'
import type { PhoneState } from '@/apps/verifier/types'
import type { ProofFormat, VerificationSession } from '@/services/apiClient'

export interface RequestItem {
  label: string
  kind: 'reveal' | 'prove'
}

export interface DisclosureItem {
  key: string
  label: string
  requested: boolean
  on: boolean
  locked: boolean
}

export interface ConsentFlowProps {
  phone: Exclude<PhoneState, 'idle'>
  status?: VerificationSession['status']
  requestId: string
  orgName: string
  purposeText: string
  format: ProofFormat
  requestItems: RequestItem[]
  disclosure: DisclosureItem[]
  gstep: number
  onToggle: (key: string) => void
  onToDisclosure: () => void
  onApprove: () => void
  onDecline: () => void
  onDone: () => void
}

const ANONCREDS_STEPS = [
  'Mở credential trong ví',
  'Đối chiếu với yêu cầu',
  'Tạo bằng chứng không tiết lộ',
  'Ẩn các trường không chia sẻ',
  'Gửi bằng chứng',
]
const W3C_STEPS = ['Mở credential trong ví', 'Kiểm tra trường được gửi', 'Gắn challenge của yêu cầu', 'Ký bằng khóa Holder', 'Gửi presentation']

function Switch({ on, disabled, label, onClick }: { on: boolean; disabled: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'w-[42px] h-6 rounded-full p-[3px] flex-none transition-colors duration-150',
        on ? 'bg-green' : 'bg-line',
        disabled && 'opacity-50 cursor-not-allowed',
      )}
    >
      <span
        className="block w-[18px] h-[18px] rounded-full bg-white transition-transform duration-150"
        style={{ transform: `translateX(${on ? 18 : 0}px)` }}
      />
    </button>
  )
}

function Outcome({ status, onDone }: { status?: VerificationSession['status']; onDone: () => void }) {
  const copy =
    status === 'declined'
      ? { ok: false, title: 'Đã từ chối yêu cầu', body: 'Bên xác minh không nhận được dữ liệu nào.' }
      : status === 'rejected'
        ? { ok: false, title: 'Bằng chứng không được chấp nhận', body: 'Bên xác minh đã từ chối bằng chứng. Thẻ có thể đã bị thu hồi hoặc hết hạn.' }
        : status === 'expired'
          ? { ok: false, title: 'Yêu cầu đã hết hạn', body: 'Nhờ bên xác minh tạo yêu cầu mới.' }
          : { ok: true, title: 'Đã gửi bằng chứng', body: 'Bên xác minh chỉ nhận những gì bạn đã duyệt.' }
  return (
    <div className="text-center py-6">
      <div
        className={cn(
          'w-12 h-12 rounded-full mx-auto flex items-center justify-center text-[22px] text-white',
          copy.ok ? 'bg-green' : 'bg-ink-3',
        )}
      >
        {copy.ok ? '✓' : '×'}
      </div>
      <h1 className="text-[22px] font-semibold mt-4">{copy.title}</h1>
      <p className="text-[14px] text-ink-3 mt-1.5">{copy.body}</p>
      <Button variant="secondary" onClick={onDone} className="mt-6">
        Về ví
      </Button>
    </div>
  )
}

export function ConsentFlow({
  phone,
  status,
  requestId,
  orgName,
  purposeText,
  format,
  requestItems,
  disclosure,
  gstep,
  onToggle,
  onToDisclosure,
  onApprove,
  onDecline,
  onDone,
}: ConsentFlowProps) {
  const reveal = requestItems.filter((item) => item.kind === 'reveal')
  const prove = requestItems.filter((item) => item.kind === 'prove')
  const sharing = disclosure.filter((item) => item.on)

  return (
    <Card padding="md" className="w-full max-w-[460px]">
      {phone === 'scan' && (
        <div className="flex items-center gap-3 py-6">
          <span className="w-5 h-5 rounded-full border-2 border-line border-t-ink animate-[spin_0.9s_linear_infinite]" aria-hidden />
          <span>Đang tải yêu cầu…</span>
        </div>
      )}

      {phone === 'request' && (
        <div>
          <div className="eyebrow">Yêu cầu xác minh</div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] mt-1">{orgName} muốn xác minh căn cước của bạn</h1>
          {purposeText && <p className="text-[14px] text-ink-3 mt-2">{purposeText}</p>}

          {reveal.length > 0 && (
            <section className="mt-6">
              <h2 className="text-[14px] font-semibold">Họ sẽ thấy giá trị</h2>
              <ul className="mt-2 divide-y divide-line-2 border-y border-line-2">
                {reveal.map((item) => (
                  <li key={item.label} className="py-2.5 text-[14px]">
                    {item.label}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {prove.length > 0 && (
            <section className="mt-6">
              <h2 className="text-[14px] font-semibold">Họ chỉ nhận câu trả lời đúng hoặc sai</h2>
              <ul className="mt-2 divide-y divide-line-2 border-y border-line-2">
                {prove.map((item) => (
                  <li key={item.label} className="py-2.5 text-[14px] flex justify-between gap-3">
                    <span>{item.label}</span>
                    <span className="text-green text-[13px]">Không lộ dữ liệu</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {format === 'w3c-vc' && (
            <p className="text-[13px] text-ink-3 mt-4">Ví gửi họ tên và DID Holder trong một presentation có chữ ký.</p>
          )}

          <Button onClick={onToDisclosure} className="w-full mt-7">
            Chọn dữ liệu chia sẻ
          </Button>
          <Button variant="ghost" onClick={onDecline} className="w-full mt-1">
            Từ chối
          </Button>
          <div className="data text-[11px] text-ink-4 text-center mt-3">{requestId}</div>
        </div>
      )}

      {phone === 'disclosure' && (
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em]">Chọn trường được gửi</h1>
          <p className="text-[14px] text-ink-3 mt-1.5">Chỉ những trường bên xác minh hỏi mới bật được.</p>

          <ul className="mt-5 divide-y divide-line-2 border-y border-line-2">
            {disclosure.map((item) => (
              <li key={item.key} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <div className={cn('text-[14px] font-medium', !item.requested && 'text-ink-4')}>{item.label}</div>
                  <div className={cn('text-[13px]', item.on ? 'text-ink-3' : item.requested ? 'text-amber' : 'text-ink-4')}>
                    {item.on ? 'Sẽ gửi' : item.requested ? 'Bạn đã tắt' : 'Không được hỏi'}
                  </div>
                </div>
                <Switch on={item.on} disabled={item.locked} label={`Gửi ${item.label}`} onClick={() => onToggle(item.key)} />
              </li>
            ))}
          </ul>

          <p className="text-[14px] mt-5">
            Gửi {sharing.length} trường
            {prove.length > 0 && <>, chứng minh {prove.length} điều kiện</>}.
          </p>

          <Button onClick={onApprove} className="w-full mt-5">
            Duyệt và gửi
          </Button>
          <Button variant="ghost" onClick={onDecline} className="w-full mt-1">
            Từ chối
          </Button>
        </div>
      )}

      {phone === 'generating' && (
        <div className="py-2">
          <h1 className="text-[20px] font-semibold">Đang tạo bằng chứng</h1>
          <StepList className="mt-5" steps={format === 'w3c-vc' ? W3C_STEPS : ANONCREDS_STEPS} current={gstep + 1} />
        </div>
      )}

      {phone === 'sent' && <Outcome status={status} onDone={onDone} />}
    </Card>
  )
}
