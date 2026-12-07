import type { ReactNode } from 'react'

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="block text-[14px] font-medium mb-1.5">
        {label}
        {hint && <span className="font-normal text-ink-4"> {hint}</span>}
      </span>
      {children}
    </label>
  )
}
