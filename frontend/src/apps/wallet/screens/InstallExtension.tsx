import { Button, Card } from '@/components/primitives'
import type { InstallState } from '../types'

export interface InstallExtensionProps {
  install: InstallState
  installPct: number
  onInstall: () => void
}

export function InstallExtension({ install, installPct, onInstall }: InstallExtensionProps) {
  const pct = Math.round(installPct)

  return (
    <Card className="w-full max-w-[480px] mt-10">
      <h1 className="text-[24px] font-semibold tracking-[-0.02em]">Tạo ví cho tài khoản này</h1>
      <p className="text-[15px] text-ink-3 mt-2 leading-[1.6]">
        Ví giữ credential, link secret và khóa Holder của bạn. Trong bản demo, ví nằm trên máy chủ Hust Identify
        và gắn với tài khoản đăng nhập.
      </p>

      <div className="mt-7">
        {install === 'idle' && <Button onClick={onInstall}>Tạo ví</Button>}

        {install === 'busy' && (
          <div>
            <div className="flex justify-between text-[14px] text-ink-3 mb-2">
              <span>Đang tạo ví</span>
              <span className="tabular-nums">{pct}%</span>
            </div>
            <div className="h-1.5 bg-line-2 rounded-full overflow-hidden">
              <div className="h-full bg-ink transition-[width] duration-300 ease-out" style={{ width: `${installPct}%` }} />
            </div>
          </div>
        )}

        {install === 'done' && <div className="text-green font-medium">✓ Đã tạo ví</div>}
      </div>
    </Card>
  )
}
