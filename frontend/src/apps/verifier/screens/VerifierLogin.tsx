import { AccountPicker } from '@/components/AccountPicker'
import { Brand } from '@/components/Brand'
import { Card, Notice } from '@/components/primitives'
import type { GoogleAccount } from '@/services/authService'

export interface VerifierLoginProps {
  busy: boolean
  error: string | null
  onSubmit: (account: GoogleAccount) => void
}

const DEMO_VERIFIER = 'verifier@ntq-solution.com.vn'

export function VerifierLogin({ busy, error, onSubmit }: VerifierLoginProps) {
  return (
    <div className="min-h-screen bg-bg-page text-ink flex flex-col items-center px-6 pt-6 pb-16">
      <div className="w-full max-w-[1120px]">
        <Brand role="Verifier" />
      </div>
      <Card className="w-full max-w-[420px] mt-16">
        <h1 className="text-[24px] font-semibold tracking-[-0.02em]">Đăng nhập cổng Verifier</h1>
        <p className="text-[14px] text-ink-3 mt-1.5 leading-[1.6]">
          Dùng email công ty. Chỉ tên miền đã đăng ký với Issuer mới vào được.
        </p>
        <div className="mt-6">
          <AccountPicker demoLabels={[DEMO_VERIFIER]} onAccount={onSubmit} disabled={busy} />
        </div>
        {busy && <p className="text-[14px] text-ink-3 mt-3">Đang kiểm tra tổ chức…</p>}
        {error && <Notice className="mt-4">{error}</Notice>}
      </Card>
    </div>
  )
}
