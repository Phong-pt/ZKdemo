import { cn } from '@/lib/cn'
import { OptionRow } from '../../components/OptionRow'
import { CONDS } from '../../types'

export interface Step3ConditionsProps {
  ageOn: boolean
  age: number
  supported: string[]
  conds: Record<string, boolean>
  onToggleAge: () => void
  onAgeMinus: () => void
  onAgePlus: () => void
  onToggleCond: (key: string) => void
}

const stepper =
  'w-10 h-10 border border-line bg-white rounded-[var(--radius-ctl)] flex items-center justify-center text-[18px] hover:border-ink disabled:opacity-40'

export function Step3Conditions({
  ageOn,
  age,
  supported,
  conds,
  onToggleAge,
  onAgeMinus,
  onAgePlus,
  onToggleCond,
}: Step3ConditionsProps) {
  const ageSupported = supported.includes('age')
  return (
    <div>
      <h2 className="text-[22px] font-semibold tracking-[-0.02em]">Điều kiện cần chứng minh</h2>
      <p className="text-[14px] text-ink-3 mt-1.5">Ví trả lời đúng hoặc sai, giá trị gốc vẫn ở lại trong ví.</p>

      <div className={cn('mt-6 rounded-[var(--radius-ctl)] border px-5 py-4', ageOn ? 'border-ink border-2 bg-bg-sunken' : 'border-line bg-white')}>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <label className={cn('flex items-center gap-3', !ageSupported && !ageOn && 'opacity-50')}>
            <input
              type="checkbox"
              checked={ageOn}
              disabled={!ageOn && !ageSupported}
              onChange={onToggleAge}
              className="w-[18px] h-[18px] accent-[var(--color-ink)]"
            />
            <span className="text-[15px] font-medium">Người dùng từ</span>
          </label>
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Giảm tuổi" onClick={onAgeMinus} disabled={!ageOn} className={stepper}>
              −
            </button>
            <output className="text-[24px] font-semibold tabular-nums min-w-[48px] text-center">{age}</output>
            <button type="button" aria-label="Tăng tuổi" onClick={onAgePlus} disabled={!ageOn} className={stepper}>
              +
            </button>
            <span className="text-[15px] ml-1">tuổi trở lên</span>
          </div>
        </div>
        <p className="text-[13px] text-ink-3 mt-3">
          {ageSupported
            ? 'Ngưỡng tính theo ngày hôm nay, giờ Việt Nam. Bên bạn không nhận ngày sinh.'
            : 'Schema đang dùng chưa có trường ngày sinh dạng số, cần schema 2.0.'}
        </p>
      </div>

      <div className="mt-4 border border-line rounded-[var(--radius-ctl)] divide-y divide-line-2 overflow-hidden">
        {CONDS.map((cond) => {
          const on = !!conds[cond.key]
          const enabled = supported.includes(cond.key) || on
          return (
            <OptionRow
              key={cond.key}
              on={on}
              disabled={!enabled}
              title={cond.label}
              desc={supported.includes(cond.key) ? cond.desc : 'Schema đang dùng chưa hỗ trợ điều kiện này.'}
              onToggle={() => onToggleCond(cond.key)}
            />
          )
        })}
      </div>
    </div>
  )
}
