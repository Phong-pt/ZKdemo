import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

type Tone = 'error' | 'warn' | 'info' | 'ok'

const toneClass: Record<Tone, string> = {
  error: 'bg-seal-bg text-seal border-seal/25',
  warn: 'bg-amber-bg text-amber border-amber/25',
  info: 'bg-blue-bg text-blue border-blue/20',
  ok: 'bg-green-bg text-green border-green-line',
}

export function Notice({
  tone = 'error',
  className,
  children,
  onDismiss,
}: {
  tone?: Tone
  className?: string
  children: ReactNode
  onDismiss?: () => void
}) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('flex gap-3 items-start rounded-[var(--radius-ctl)] border px-4 py-3 text-sm', toneClass[tone], className)}
    >
      <div className="flex-1 min-w-0">{children}</div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Đóng thông báo" className="opacity-70 hover:opacity-100">
          ×
        </button>
      )}
    </div>
  )
}
