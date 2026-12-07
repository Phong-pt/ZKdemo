import { Button, Card, Field } from '@/components/primitives'
import { KycProgressHeader } from '../components/KycProgressHeader'
import type { IdentityForm } from '../types'

export interface KycReviewProps {
  form: IdentityForm
  onChange: (field: keyof IdentityForm, value: string) => void
  onRetake: () => void
  onSubmit: () => void
}

const FIELDS: Array<[key: keyof IdentityForm, label: string, placeholder: string, wide?: boolean]> = [
  ['cccd', 'Số định danh', '012345678901'],
  ['name', 'Họ và tên', 'NGUYỄN VĂN A'],
  ['dob', 'Ngày sinh', '01/01/1990'],
  ['sex', 'Giới tính', 'Nam'],
  ['nationality', 'Quốc tịch', 'Việt Nam'],
  ['expiry', 'Có giá trị đến', '01/01/2030'],
  ['origin', 'Quê quán', 'Xã, tỉnh', true],
  ['residence', 'Nơi thường trú', 'Số nhà, đường, phường, tỉnh', true],
]

export function KycReview({ form, onChange, onRetake, onSubmit }: KycReviewProps) {
  const complete = Object.values(form).every((value) => value.trim().length > 0)

  return (
    <Card padding="none" className="w-full max-w-[720px] mt-6 overflow-hidden">
      <KycProgressHeader step={3} total={3} />

      <form
        className="px-8 max-sm:px-5 py-8"
        onSubmit={(e) => {
          e.preventDefault()
          if (complete) onSubmit()
        }}
      >
        <div className="flex justify-between items-start gap-4 flex-wrap">
          <div>
            <h1 className="text-[24px] font-semibold tracking-[-0.02em]">Kiểm tra thông tin trên thẻ</h1>
            <p className="text-[14px] text-ink-3 mt-1.5">Sửa trường nào đọc sai. Issuer sẽ đối chiếu từng trường với hồ sơ gốc.</p>
          </div>
          <Button variant="ghost" size="sm" onClick={onRetake}>
            Quét lại
          </Button>
        </div>

        <div className="mt-7 grid sm:grid-cols-2 gap-x-5 gap-y-4">
          {FIELDS.map(([key, label, placeholder, wide]) => (
            <div key={key} className={wide ? 'sm:col-span-2' : undefined}>
              <Field label={label}>
                <input
                  value={form[key]}
                  placeholder={placeholder}
                  onChange={(e) => onChange(key, e.target.value)}
                  className={key === 'cccd' ? 'field font-mono' : 'field'}
                  inputMode={key === 'cccd' ? 'numeric' : undefined}
                />
              </Field>
            </div>
          ))}
        </div>

        <Button type="submit" disabled={!complete} className="w-full mt-8">
          Gửi hồ sơ cho Issuer
        </Button>
      </form>
    </Card>
  )
}
