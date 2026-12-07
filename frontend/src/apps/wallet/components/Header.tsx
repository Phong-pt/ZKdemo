import { Brand } from '@/components/Brand'

export interface HeaderProps {
  accountEmail?: string
  onSignOut?: () => void
}

export function Header({ accountEmail, onSignOut }: HeaderProps) {
  return (
    <header className="w-full max-w-[1120px] flex items-center justify-between gap-4 flex-wrap">
      <Brand role="Ví" />
      <nav className="flex items-center gap-5 text-[14px]">
        <a href="/issuer" target="_blank" rel="noreferrer" className="text-ink-3 hover:text-ink">
          Issuer
        </a>
        <a href="/verifier" target="_blank" rel="noreferrer" className="text-ink-3 hover:text-ink">
          Verifier
        </a>
        {accountEmail && (
          <>
            <span className="w-px h-4 bg-line" aria-hidden />
            <span className="text-ink-2 max-w-[220px] truncate max-sm:hidden">{accountEmail}</span>
            {onSignOut && (
              <button type="button" onClick={onSignOut} className="text-ink-3 hover:text-ink underline underline-offset-4">
                Đăng xuất
              </button>
            )}
          </>
        )}
      </nav>
    </header>
  )
}
