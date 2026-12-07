import { Card } from '@/components/primitives'
import type { GoogleAccount } from '@/services/authService'

export interface SignedInProps {
  account: GoogleAccount
}

export function Spinner({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <span
      className={`${className} inline-block rounded-full border-2 border-line border-t-ink animate-[spin_0.9s_linear_infinite]`}
      aria-hidden
    />
  )
}

export function SignedIn({ account }: SignedInProps) {
  return (
    <Card className="w-full max-w-[420px] mt-10 flex items-center gap-4">
      <Spinner className="w-6 h-6 flex-none" />
      <div className="min-w-0">
        <div className="font-semibold">Đang mở ví của {account.name}</div>
        <div className="text-[14px] text-ink-3 truncate">{account.email}</div>
      </div>
    </Card>
  )
}
