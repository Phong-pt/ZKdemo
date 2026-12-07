import { AccountPicker } from '@/components/AccountPicker'
import { Card } from '@/components/primitives'
import type { GoogleAccount } from '@/services/authService'

const DEMO_LABELS = ['nguoi-dung-a', 'nguoi-dung-b']

export interface GoogleModalProps {
  onAccount: (account: GoogleAccount) => void
}

export function GoogleModal({ onAccount }: GoogleModalProps) {
  return (
    <Card className="w-full max-w-[420px] mt-10">
      <h1 className="text-[24px] font-semibold tracking-[-0.02em]">Chọn tài khoản</h1>
      <p className="text-[14px] text-ink-3 mt-1.5">Mỗi tài khoản có một ví và một thẻ riêng.</p>
      <div className="mt-6">
        <AccountPicker demoLabels={DEMO_LABELS} onAccount={onAccount} />
      </div>
    </Card>
  )
}
