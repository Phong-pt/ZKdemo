import { Notice } from '@/components/primitives'
import { OptionRow } from '../../components/OptionRow'
import type { Claim } from '../../types'

export interface Step2ClaimsProps {
  claims: Claim[]
  schemaError: string | null
  reveal: Record<string, boolean>
  onToggle: (key: string) => void
}

export function Step2Claims({ claims, schemaError, reveal, onToggle }: Step2ClaimsProps) {
  return (
    <div>
      <h2 className="text-[22px] font-semibold tracking-[-0.02em]">Trường cần xem giá trị</h2>
      <p className="text-[14px] text-ink-3 mt-1.5">Trường không chọn sẽ không bao giờ được gửi tới bạn.</p>

      {schemaError && <Notice tone="warn" className="mt-4">{schemaError}</Notice>}

      {claims.length === 0 && !schemaError && <p className="mt-6 text-[14px] text-ink-3">Đang đọc schema từ registry…</p>}
      {claims.length > 0 && (
        <div className="mt-6 border border-line rounded-[var(--radius-ctl)] divide-y divide-line-2 overflow-hidden">
          {claims.map((claim) => (
            <OptionRow
              key={claim.key}
              on={!!reveal[claim.key]}
              title={claim.label}
              desc={claim.desc}
              onToggle={() => onToggle(claim.key)}
            />
          ))}
        </div>
      )}
    </div>
  )
}
