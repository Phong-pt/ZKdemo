import { cn } from '@/lib/cn'

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('w-6 h-6 flex-none', className)} aria-hidden>
      <circle cx="12" cy="12" r="10.6" fill="none" stroke="var(--color-seal)" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="7.6" fill="none" stroke="var(--color-seal)" strokeWidth="0.8" />
      <path
        d="M12 6.9l1.37 2.95 3.23.37-2.4 2.2.65 3.18L12 14.02 9.15 15.6l.65-3.18-2.4-2.2 3.23-.37z"
        fill="var(--color-seal)"
      />
    </svg>
  )
}

export function Brand({ role, className }: { role?: string; className?: string }) {
  return (
    <a href="/" className={cn('grid grid-cols-[24px_max-content] items-center gap-x-2.5 gap-y-0.5 text-ink no-underline', className)}>
      <BrandMark className={role ? 'row-span-2' : undefined} />
      <span className="text-[16px] font-semibold tracking-[-0.01em] whitespace-nowrap">Hust Identify</span>
      {role && <span className="col-start-2 text-[13px] text-ink-3">{role}</span>}
    </a>
  )
}
