import { Button, Card } from '@/components/primitives'

export interface PasskeySetupProps {
  onCreatePasskey: () => void
  mode?: 'create' | 'unlock'
}

const COPY = {
  create: {
    step: 'Bước 2 trên 2',
    title: 'Thêm passkey',
    description: 'Passkey dùng vân tay, khuôn mặt hoặc mã PIN của thiết bị để mở ví và duyệt mỗi lần chia sẻ.',
    action: 'Tạo passkey',
  },
  unlock: {
    step: 'Ví đã có trên tài khoản này',
    title: 'Mở khóa ví',
    description: 'Xác thực bằng passkey đã đăng ký cho tài khoản này.',
    action: 'Mở khóa bằng passkey',
  },
}

export function PasskeyIcon({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
      <path d="M14 30c0-6 4.5-11 10-11s10 5 10 11" />
      <path d="M19 30c0-3 2.2-6 5-6s5 3 5 6v3" />
      <path d="M24 30v8" />
      <path d="M9 24c1.5-9 8-15 15-15s13.5 6 15 15" />
      <path d="M34 33c0 2-.3 4-1 6" />
      <path d="M14 34c.2 2 .7 3.5 1.4 5" />
    </svg>
  )
}

export function PasskeySetup({ onCreatePasskey, mode = 'create' }: PasskeySetupProps) {
  const copy = COPY[mode]
  return (
    <Card className="w-full max-w-[440px] mt-10">
      <div className="eyebrow">{copy.step}</div>
      <div className="flex gap-5 items-start mt-3">
        <div className="text-ink flex-none mt-1">
          <PasskeyIcon />
        </div>
        <div>
          <h1 className="text-[24px] font-semibold tracking-[-0.02em]">{copy.title}</h1>
          <p className="text-[14px] text-ink-3 mt-1.5 leading-[1.6]">{copy.description}</p>
        </div>
      </div>
      <Button onClick={onCreatePasskey} className="w-full mt-7">
        {copy.action}
      </Button>
    </Card>
  )
}
