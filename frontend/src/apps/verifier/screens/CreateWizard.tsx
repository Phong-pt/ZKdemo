import { Button, Card } from '@/components/primitives'
import { cn } from '@/lib/cn'
import { claimsOf } from '../derived'
import type { VerifierState } from '../types'
import { Step1Basics } from './wizard/Step1Basics'
import { Step2Claims } from './wizard/Step2Claims'
import { Step3Conditions } from './wizard/Step3Conditions'
import { Step4Issuers } from './wizard/Step4Issuers'
import { Step5Review } from './wizard/Step5Review'

export interface CreateWizardProps {
  state: VerifierState
  onName: (value: string) => void
  onDesc: (value: string) => void
  onPurpose: (value: string) => void
  onToggleReveal: (key: string) => void
  onUseW3c: (enabled: boolean) => void
  onToggleAge: () => void
  onAgeMinus: () => void
  onAgePlus: () => void
  onToggleCond: (key: string) => void
  onBack: () => void
  onNext: () => void
}

const STEPS = ['Thông tin', 'Trường cần xem', 'Điều kiện', 'Issuer', 'Xem lại']

function W3cNote({ title, children }: { title: string; children: string }) {
  return (
    <div>
      <h2 className="text-[22px] font-semibold tracking-[-0.02em]">{title}</h2>
      <p className="text-[15px] text-ink-3 mt-2 max-w-[560px]">{children}</p>
    </div>
  )
}

export function CreateWizard({
  state,
  onName,
  onDesc,
  onPurpose,
  onToggleReveal,
  onUseW3c,
  onToggleAge,
  onAgeMinus,
  onAgePlus,
  onToggleCond,
  onBack,
  onNext,
}: CreateWizardProps) {
  const w3c = state.format === 'w3c-vc'
  return (
    <div>
      <h1 className="text-[30px] max-sm:text-[26px] font-semibold tracking-[-0.025em]">Tạo yêu cầu xác minh</h1>
      <ol className="flex gap-1 mt-5 mb-6 overflow-x-auto" aria-label="Các bước">
        {STEPS.map((label, i) => {
          const index = i + 1
          const done = state.wizard > index
          const current = state.wizard === index
          return (
            <li key={label} className="flex-1 min-w-[110px]" aria-current={current ? 'step' : undefined}>
              <div className={cn('h-1 rounded-full', done || current ? 'bg-ink' : 'bg-line')} />
              <div className={cn('text-[13px] mt-2', current ? 'text-ink font-semibold' : done ? 'text-ink-2' : 'text-ink-4')}>
                {index}. {label}
              </div>
            </li>
          )
        })}
      </ol>

      <Card>
        {state.wizard === 1 && (
          <Step1Basics
            name={state.name}
            desc={state.desc}
            purpose={state.purpose}
            format={state.format}
            onName={onName}
            onDesc={onDesc}
            onPurpose={onPurpose}
            onFormat={onUseW3c}
          />
        )}
        {state.wizard === 2 &&
          (w3c ? (
            <W3cNote title="Trường cần xem">
              Người giữ thẻ gửi họ tên và DID Holder gắn với credential đã ký. Định dạng này không cho chọn từng trường.
            </W3cNote>
          ) : (
            <Step2Claims
              claims={claimsOf(state).filter(({ key }) => !state.ageOn || key !== 'dob')}
              schemaError={state.schemaError}
              reveal={state.reveal}
              onToggle={onToggleReveal}
            />
          ))}
        {state.wizard === 3 &&
          (w3c ? (
            <W3cNote title="Điều kiện cần chứng minh">
              Cổng kiểm tra chữ ký Issuer, thời hạn của VC và chữ ký Holder gắn với challenge của yêu cầu này.
            </W3cNote>
          ) : (
            <Step3Conditions
              ageOn={state.ageOn}
              age={state.age}
              supported={state.schema.conditions ?? ['credValid']}
              conds={state.conds}
              onToggleAge={onToggleAge}
              onAgeMinus={onAgeMinus}
              onAgePlus={onAgePlus}
              onToggleCond={onToggleCond}
            />
          ))}
        {state.wizard === 4 &&
          (w3c ? (
            <W3cNote title="Issuer được tin cậy">Chỉ chấp nhận VC ký bằng DID của Issuer NX Cred.</W3cNote>
          ) : (
            <Step4Issuers />
          ))}
        {state.wizard === 5 && <Step5Review state={state} />}

        <div className="flex justify-between gap-3 mt-8 pt-6 border-t border-line-2">
          <Button variant="secondary" onClick={onBack}>
            {state.wizard === 1 ? 'Hủy' : 'Quay lại'}
          </Button>
          <Button onClick={onNext}>{state.wizard === 5 ? 'Tạo yêu cầu' : 'Tiếp tục'}</Button>
        </div>
      </Card>
    </div>
  )
}
