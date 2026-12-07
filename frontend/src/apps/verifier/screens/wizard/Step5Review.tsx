import { activeConds, disclosurePercent, minimalLabel, revealedClaims, withheldClaims } from '../../derived'
import { conditionLabel, type VerifierState } from '../../types'

export interface Step5ReviewProps {
  state: VerifierState
}

function List({ title, items, empty, tone }: { title: string; items: string[]; empty: string; tone?: string }) {
  return (
    <div>
      <h3 className="text-[14px] font-semibold">{title}</h3>
      {items.length ? (
        <ul className="mt-2 flex flex-col gap-1.5">
          {items.map((item) => (
            <li key={item} className={`text-[14px] ${tone ?? ''}`}>
              {item}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[14px] text-ink-4 mt-2">{empty}</p>
      )}
    </div>
  )
}

export function Step5Review({ state }: Step5ReviewProps) {
  const revealed = revealedClaims(state).map((c) => c.label)
  if (state.format === 'w3c-vc') revealed.push('DID Holder')
  const prove = [...(state.ageOn ? [conditionLabel('age', state.age)] : []), ...activeConds(state).map((c) => c.label)]
  const withheld = withheldClaims(state).map((c) => c.label)
  const pct = disclosurePercent(state)

  return (
    <div>
      <h2 className="text-[22px] font-semibold tracking-[-0.02em]">Xem lại yêu cầu</h2>
      <p className="text-[14px] text-ink-3 mt-1.5">
        {state.name}
        {state.purpose && <>. Người dùng sẽ thấy lý do: “{state.purpose}”</>}
      </p>

      <div className="mt-6 grid sm:grid-cols-3 gap-6 border-y border-line py-5">
        <List title="Nhận giá trị" items={revealed} empty="Không trường nào" />
        <List title="Chứng minh" items={prove} empty="Không có điều kiện" tone="text-blue" />
        <List title="Không nhận" items={withheld} empty="Không có" tone="text-ink-4" />
      </div>

      {state.format === 'anoncreds' && (
        <div className="mt-5">
          <div className="flex justify-between items-baseline text-[14px]">
            <span className="font-medium">{minimalLabel(pct)}</span>
            <span className="text-ink-3 tabular-nums">{pct}% số trường</span>
          </div>
          <div className="flex gap-1 mt-2" aria-hidden>
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i} className={`flex-1 h-1.5 rounded-full ${i < Math.round(pct / 10) ? 'bg-ink' : 'bg-line-2'}`} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
