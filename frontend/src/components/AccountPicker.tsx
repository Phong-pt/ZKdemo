import { useEffect, useRef, useState } from 'react'
import { authService, demoAccount, type GoogleAccount } from '@/services/authService'

export function AccountPicker({
  demoLabels,
  onAccount,
  disabled = false,
}: {
  demoLabels: string[]
  onAccount: (account: GoogleAccount) => void
  disabled?: boolean
}) {
  const buttonRef = useRef<HTMLDivElement>(null)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    let cancelled = false
    if (buttonRef.current) {
      authService.mountSignInButton(buttonRef.current, onAccount).then((ok) => {
        if (!cancelled) setMounted(ok)
      })
    }
    return () => {
      cancelled = true
    }
  }, [onAccount])

  return (
    <div className="flex flex-col gap-2">
      <div ref={buttonRef} className={mounted ? 'min-h-[44px]' : 'hidden'} />
      {!mounted &&
        demoLabels.map((label) => {
          const account = demoAccount(label)
          return (
            <button
              key={label}
              type="button"
              disabled={disabled}
              onClick={() => onAccount(account)}
              className="w-full flex items-center gap-3 px-3.5 py-3 rounded-[var(--radius-ctl)] border border-line bg-white text-left transition-colors duration-150 hover:border-ink disabled:opacity-50"
            >
              <span className="w-9 h-9 rounded-full bg-bg-muted text-ink font-semibold flex items-center justify-center flex-none">
                {account.avatarInitial}
              </span>
              <span className="min-w-0">
                <span className="block text-[14px] font-medium truncate">{account.name}</span>
                <span className="block text-[13px] text-ink-3 truncate">{account.email}</span>
              </span>
            </button>
          )
        })}
    </div>
  )
}
