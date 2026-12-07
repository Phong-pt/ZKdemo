import { useState } from 'react'
import { QrCode } from '@/apps/wallet/components/QrCode'
import { Button, Card } from '@/components/primitives'

export interface LiveSessionProps {
  verificationUrl: string
  name: string
  requestId: string
  expirySeconds: number
}

export function LiveSession({ verificationUrl, name, requestId, expirySeconds }: LiveSessionProps) {
  const [copyStatus, setCopyStatus] = useState('')
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(verificationUrl)
      setCopyStatus('Đã chép liên kết')
    } catch {
      setCopyStatus('Không chép được, hãy chọn liên kết bên dưới')
    }
  }
  const mins = Math.floor(expirySeconds / 60)
  const secs = expirySeconds % 60
  const low = expirySeconds <= 60

  return (
    <div>
      <h1 className="text-[30px] max-sm:text-[26px] font-semibold tracking-[-0.025em]">Đưa mã cho người dùng quét</h1>
      <p className="text-[15px] text-ink-3 mt-1.5">{name}</p>

      <Card className="mt-7 grid md:grid-cols-[auto_minmax(0,1fr)] gap-10 items-center">
        <div className="p-4 border border-line rounded-[var(--radius-ctl)] bg-white w-fit mx-auto">
          <QrCode value={verificationUrl} size={232} />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 text-[15px] font-medium" role="status">
            <span className="w-2 h-2 rounded-full bg-blue animate-[breathe_1.4s_ease-in-out_infinite]" aria-hidden />
            Đang chờ người dùng duyệt trên ví
          </div>
          <div className="mt-6">
            <div className="text-[13px] text-ink-3">Hết hạn sau</div>
            <div className={`text-[40px] font-semibold tabular-nums tracking-[-0.02em] leading-tight ${low ? 'text-seal' : ''}`}>
              {mins}:{String(secs).padStart(2, '0')}
            </div>
          </div>
          <div className="flex gap-2.5 mt-6 flex-wrap">
            <Button variant="secondary" onClick={() => void copyLink()}>
              Chép liên kết
            </Button>
            <a
              href={verificationUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center px-5 py-3 rounded-[var(--radius-ctl)] border border-line bg-white text-[15px] font-medium hover:border-ink"
            >
              Mở trong ví
            </a>
          </div>
          {copyStatus && (
            <p className="mt-3 text-[13px] text-ink-3" role="status">
              {copyStatus}
            </p>
          )}
          <a className="block mt-4 data text-[12px] text-ink-4 break-all" href={verificationUrl}>
            {verificationUrl}
          </a>
          <div className="data text-[11px] text-ink-4 mt-1">Mã phiên {requestId}</div>
        </div>
      </Card>
    </div>
  )
}
