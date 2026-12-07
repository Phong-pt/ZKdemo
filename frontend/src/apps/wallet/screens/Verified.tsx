import { IdCard } from '@/components/IdCard'
import { Button } from '@/components/primitives'
import type { VerifiedIdentity } from '@/services/kycService'

export interface VerifiedProps {
  identity: VerifiedIdentity | null
  onOpenWallet: () => void
}

export function Verified({ identity, onOpenWallet }: VerifiedProps) {
  return (
    <main className="w-full max-w-[520px] mt-10 flex flex-col items-center text-center">
      {identity && <IdCard identity={identity} stamp stampDelay={0.25} />}
      <h1 className="text-[28px] font-semibold tracking-[-0.02em] mt-9">Thẻ đã vào ví</h1>
      <p className="text-[15px] text-ink-3 mt-2 max-w-[400px]">
        Issuer đã ký credential căn cước cho tài khoản này. Bạn có thể dùng thẻ để trả lời yêu cầu xác minh.
      </p>
      <Button onClick={onOpenWallet} className="mt-7 min-w-[200px]">
        Mở ví
      </Button>
    </main>
  )
}
