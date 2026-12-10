import { useState } from 'react'
import { IdCard } from '@/components/IdCard'
import { Button, Card, Notice } from '@/components/primitives'
import type { GoogleAccount } from '@/services/authService'
import type { VerifiedIdentity } from '@/services/kycService'
import { apiClient } from '@/services/apiClient'

export interface WalletDashboardProps {
  account: GoogleAccount
  verifiedIdentity: VerifiedIdentity | null
  hasPasskey: boolean
  credentialRevoked: boolean
  onStartKyc: () => void
  onOpenCard: () => void
}

export function WalletDashboard({
  account,
  verifiedIdentity,
  hasPasskey,
  credentialRevoked,
  onStartKyc,
  onOpenCard,
}: WalletDashboardProps) {
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')

  const exportCredential = async () => {
    setExporting(true)
    setExportError('')
    try {
      const credential = await apiClient.exportW3c()
      const url = URL.createObjectURL(new Blob([JSON.stringify(credential, null, 2)], { type: 'application/vc+ld+json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = 'hust-identify-identity.vc.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Không tải được credential')
    } finally {
      setExporting(false)
    }
  }

  return (
    <main className="w-full max-w-[1120px] mt-6 grid lg:grid-cols-[minmax(0,1fr)_320px] gap-10 items-start">
      <section aria-labelledby="wallet-title">
        <div className="flex items-baseline justify-between gap-4 mb-5 max-w-[560px]">
          <h1 id="wallet-title" className="text-[28px] font-semibold tracking-[-0.02em]">
            Ví của {account.name}
          </h1>
          <span className="text-[14px] text-ink-3">{verifiedIdentity ? '1 thẻ' : 'Chưa có thẻ'}</span>
        </div>

        {verifiedIdentity ? (
          <div className="max-w-[560px]">
            <button
              type="button"
              onClick={onOpenCard}
              disabled={credentialRevoked}
              className="block w-full text-left rounded-[3.5%] disabled:cursor-default"
              aria-label="Xem chi tiết thẻ"
            >
              <IdCard identity={verifiedIdentity} status={credentialRevoked ? 'revoked' : 'valid'} />
            </button>
            {credentialRevoked ? (
              <div className="mt-5">
                <Notice>Hust đã thu hồi thẻ này. Bên xác minh sẽ từ chối các lần trình mới.</Notice>
                <Button onClick={onStartKyc} className="mt-4">
                  Xin cấp lại
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-3 mt-6">
                <Button onClick={onOpenCard}>Xem chi tiết</Button>
                <Button variant="secondary" disabled={exporting} onClick={() => void exportCredential()}>
                  {exporting ? 'Đang tạo tệp…' : 'Tải bản W3C VC'}
                </Button>
              </div>
            )}
            {exportError && <Notice className="mt-4">{exportError}</Notice>}
          </div>
        ) : (
          <button
            type="button"
            onClick={onStartKyc}
            className="w-full max-w-[560px] aspect-[85.6/54] rounded-[20px] border-2 border-dashed border-line bg-bg-sunken flex flex-col items-center justify-center gap-2 text-center px-8 transition-colors hover:border-ink"
          >
            <span className="text-[18px] font-semibold">Thêm thẻ căn cước</span>
            <span className="text-[14px] text-ink-3 max-w-[340px]">
              Quét CCCD, gửi hồ sơ cho Hust và nhận thẻ số vào ví.
            </span>
          </button>
        )}
      </section>

      <aside className="flex flex-col gap-4 lg:mt-14">
        <Card padding="md">
          <div className="eyebrow">Tài khoản</div>
          <div className="font-medium mt-1">{account.name}</div>
          <div className="text-[14px] text-ink-3 truncate">{account.email}</div>
          <dl className="mt-5 pt-4 border-t border-line-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[14px]">
            <dt className="text-ink-3">Passkey</dt>
            <dd className={`text-right ${hasPasskey ? 'text-green' : 'text-amber'}`}>{hasPasskey ? 'Đã bật' : 'Chưa bật'}</dd>
            <dt className="text-ink-3">Căn cước</dt>
            <dd className={`text-right ${credentialRevoked ? 'text-seal' : verifiedIdentity ? 'text-green' : 'text-amber'}`}>
              {credentialRevoked ? 'Đã thu hồi' : verifiedIdentity ? 'Đã cấp' : 'Chưa xác minh'}
            </dd>
          </dl>
          {(!verifiedIdentity || credentialRevoked) && (
            <Button size="sm" className="w-full mt-5" onClick={onStartKyc}>
              {credentialRevoked ? 'Xin cấp lại' : 'Xác minh căn cước'}
            </Button>
          )}
        </Card>
        {verifiedIdentity && !credentialRevoked && (
          <Card padding="md" sunken>
            <div className="font-medium">Trả lời yêu cầu xác minh</div>
            <p className="text-[14px] text-ink-3 mt-1 leading-[1.6]">
              Quét mã QR bên xác minh đưa, hoặc mở liên kết họ gửi. Ví sẽ hiện những gì được hỏi trước khi bạn duyệt.
            </p>
          </Card>
        )}
      </aside>
    </main>
  )
}
