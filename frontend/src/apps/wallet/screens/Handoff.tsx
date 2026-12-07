import { Button, Card, Notice, StepList } from '@/components/primitives'
import { KycProgressHeader } from '../components/KycProgressHeader'
import { QrCode } from '../components/QrCode'
import { mobileCaptureUrl } from '../handoffProtocol'

export interface HandoffProps {
  sessionId: string
  marks: number
  simulating: boolean
  error: string | null
  onSimulate: () => void
}

const STEPS = ['Điện thoại đã kết nối', 'Quét mặt trước', 'Quét mặt sau', 'Chụp khuôn mặt', 'Gửi kết quả về máy tính']

export function Handoff({ sessionId, marks, simulating, error, onSimulate }: HandoffProps) {
  const url = mobileCaptureUrl(sessionId)
  const isLocalhost = ['localhost', '127.0.0.1'].includes(window.location.hostname)

  return (
    <Card padding="none" className="w-full max-w-[720px] mt-6 overflow-hidden">
      <KycProgressHeader step={2} total={3} widthPercentOverride={50 + marks * 10} widthTransitionMs={500} />

      <div className="px-8 max-sm:px-5 py-8">
        <h1 className="text-[24px] font-semibold tracking-[-0.02em]">Quét thẻ bằng điện thoại</h1>
        <p className="text-[14px] text-ink-3 mt-1.5 max-w-[460px]">
          Mở camera điện thoại và quét mã này. Ảnh chụp ở lại trên điện thoại, chỉ các trường chữ được gửi về đây.
        </p>

        <div className="grid sm:grid-cols-[auto_minmax(0,1fr)] gap-8 mt-7 items-start">
          <div className="p-3 border border-line rounded-[var(--radius-ctl)] bg-white w-fit">
            <QrCode value={url} size={196} />
          </div>
          <div>
            <StepList steps={STEPS} current={marks + 1} />
            <a href={url} className="data text-[12px] text-ink-4 break-all block mt-5">
              {url}
            </a>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-line-2 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button variant="secondary" onClick={onSimulate} disabled={simulating || marks > 0}>
            {simulating ? 'Đang nạp hồ sơ mẫu…' : 'Dùng hồ sơ mẫu'}
          </Button>
          <span className="text-[13px] text-ink-3">Nạp một CCCD có sẵn trong cơ sở dữ liệu của Issuer.</span>
        </div>
        {error && <Notice className="mt-4">{error}</Notice>}
        {isLocalhost && (
          <Notice tone="warn" className="mt-4">
            Điện thoại không mở được địa chỉ localhost. Truy cập trang này qua IP mạng nội bộ để quét bằng thẻ thật.
          </Notice>
        )}
      </div>
    </Card>
  )
}
