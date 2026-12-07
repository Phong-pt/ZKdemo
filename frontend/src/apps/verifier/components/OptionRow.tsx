import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export function OptionRow({
  on,
  disabled = false,
  title,
  desc,
  aside,
  onToggle,
}: {
  on: boolean
  disabled?: boolean
  title: string
  desc?: string
  aside?: ReactNode
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      disabled={disabled}
      onClick={onToggle}
      className={cn(
        'w-full flex gap-3.5 items-start text-left px-4 py-3.5 transition-colors',
        on ? 'bg-bg-sunken' : 'bg-white hover:bg-bg-sunken',
        disabled && 'opacity-50 cursor-not-allowed hover:bg-white',
      )}
    >
      <span
        className={cn(
          'w-[18px] h-[18px] mt-0.5 rounded-[4px] flex-none flex items-center justify-center text-[12px] text-white border-[1.5px]',
          on ? 'bg-ink border-ink' : 'border-ink-5 bg-white',
        )}
        aria-hidden
      >
        {on ? '✓' : ''}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-[14px] font-medium">{title}</span>
        {desc && <span className="block text-[13px] text-ink-3 mt-0.5">{desc}</span>}
      </span>
      {aside}
    </button>
  )
}
