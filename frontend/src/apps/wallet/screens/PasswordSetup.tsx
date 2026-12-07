import { Button, Card } from '@/components/primitives'
import { barColor, computeStrength, STRENGTH_LABELS } from '../passwordStrength'

export interface PasswordSetupProps {
  pw: string
  pw2: string
  onPwChange: (value: string) => void
  onPw2Change: (value: string) => void
  onSubmit: () => void
}

export function PasswordSetup({ pw, pw2, onPwChange, onPw2Change, onSubmit }: PasswordSetupProps) {
  const strength = computeStrength(pw)
  const pwOk = pw.length >= 8 && pw === pw2
  const matchLabel = pw2 ? (pw === pw2 ? 'Hai mật khẩu khớp' : 'Hai mật khẩu chưa khớp') : ''

  return (
    <Card className="w-full max-w-[440px] mt-10">
      <div className="eyebrow">Bước 1 trên 2</div>
      <h1 className="text-[24px] font-semibold tracking-[-0.02em] mt-1">Đặt mật khẩu ví</h1>
      <p className="text-[14px] text-ink-3 mt-2">Tối thiểu 8 ký tự. Bước sau sẽ thêm passkey để mở ví.</p>

      <form
        className="mt-6 flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (pwOk) onSubmit()
        }}
      >
        <input
          type="password"
          autoComplete="new-password"
          aria-label="Mật khẩu"
          placeholder="Mật khẩu"
          value={pw}
          onChange={(e) => onPwChange(e.target.value)}
          className="field"
        />
        <input
          type="password"
          autoComplete="new-password"
          aria-label="Nhập lại mật khẩu"
          placeholder="Nhập lại mật khẩu"
          value={pw2}
          onChange={(e) => onPw2Change(e.target.value)}
          className="field"
        />

        <div className="flex gap-1.5 mt-1">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex-1 h-1 rounded-full" style={{ background: barColor(strength, i) }} />
          ))}
        </div>
        <div className="flex justify-between text-[13px] text-ink-3">
          <span>{STRENGTH_LABELS[strength]}</span>
          <span>{matchLabel}</span>
        </div>

        <Button type="submit" disabled={!pwOk} className="mt-3 w-full">
          Lưu mật khẩu
        </Button>
      </form>
    </Card>
  )
}
