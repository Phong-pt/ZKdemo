import type { ReactNode } from 'react'
import { Brand } from '@/components/Brand'
import { cn } from '@/lib/cn'

export interface PortalNavItem {
  key: string
  label: string
  active: boolean
  count?: number
  onClick: () => void
}

export function PortalShell({
  role,
  subtitle,
  nav,
  footer,
  children,
}: {
  role: string
  subtitle?: string
  nav: PortalNavItem[]
  footer?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="min-h-screen bg-bg-page text-ink md:grid md:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="md:sticky md:top-0 md:h-screen border-b md:border-b-0 md:border-r border-line bg-bg-surface flex flex-col px-5 py-5 md:py-7">
        <Brand role={role} />
        {subtitle && <div className="text-[13px] text-ink-3 mt-3 truncate">{subtitle}</div>}
        <nav className="flex md:flex-col gap-1 mt-5 md:mt-8 overflow-x-auto -mx-2 px-2">
          {nav.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={item.onClick}
              aria-current={item.active ? 'page' : undefined}
              className={cn(
                'relative flex items-center justify-between gap-3 whitespace-nowrap text-left text-[14px] px-3 py-2 rounded-[var(--radius-ctl)] transition-colors',
                item.active ? 'bg-bg-sunken text-ink font-semibold' : 'text-ink-3 hover:text-ink hover:bg-bg-sunken',
              )}
            >
              {item.active && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-seal max-md:hidden" aria-hidden />}
              <span>{item.label}</span>
              {item.count !== undefined && item.count > 0 && (
                <span className="text-[12px] tabular-nums min-w-[22px] text-center rounded-full bg-ink text-white px-1.5">{item.count}</span>
              )}
            </button>
          ))}
        </nav>
        {footer && <div className="hidden md:block mt-auto pt-6 border-t border-line-2">{footer}</div>}
      </aside>
      <main className="min-w-0 px-6 max-sm:px-4 py-8 lg:px-12 lg:py-10">
        <div className="max-w-[980px]">{children}</div>
        {footer && <div className="md:hidden mt-10 pt-6 border-t border-line-2">{footer}</div>}
      </main>
    </div>
  )
}

export function PageTitle({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex justify-between items-end gap-6 flex-wrap mb-7">
      <div className="min-w-0">
        <h1 className="text-[30px] max-sm:text-[26px] font-semibold tracking-[-0.025em] leading-tight">{title}</h1>
        {description && <p className="text-[15px] text-ink-3 mt-1.5 max-w-[600px]">{description}</p>}
      </div>
      {action}
    </div>
  )
}
