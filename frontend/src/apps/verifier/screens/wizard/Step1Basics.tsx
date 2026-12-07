import { Field } from '@/components/primitives'
import type { ProofFormat } from '@/services/apiClient'

export interface Step1BasicsProps {
  name: string
  desc: string
  purpose: string
  format: ProofFormat
  onName: (value: string) => void
  onDesc: (value: string) => void
  onPurpose: (value: string) => void
  onFormat: (w3c: boolean) => void
}

const FORMATS: Array<[ProofFormat, string, string]> = [
  ['anoncreds', 'AnonCreds', 'Chọn từng trường, chứng minh tuổi và hạn thẻ mà không gửi giá trị.'],
  ['w3c-vc', 'W3C VC 2.0', 'Nhận họ tên và DID Holder trong presentation có chữ ký.'],
]

export function Step1Basics({ name, desc, purpose, format, onName, onDesc, onPurpose, onFormat }: Step1BasicsProps) {
  return (
    <div>
      <h2 className="text-[22px] font-semibold tracking-[-0.02em]">Bạn cần xác minh điều gì?</h2>
      <div className="mt-6 grid gap-5 max-w-[560px]">
        <Field label="Tên yêu cầu">
          <input value={name} onChange={(e) => onName(e.target.value)} placeholder="Kiểm tra đủ tuổi" className="field" />
        </Field>
        <Field label="Mô tả nội bộ">
          <input value={desc} onChange={(e) => onDesc(e.target.value)} placeholder="Khách mua hàng giới hạn độ tuổi" className="field" />
        </Field>
        <Field label="Lý do hiện cho người dùng" hint="(không bắt buộc)">
          <input value={purpose} onChange={(e) => onPurpose(e.target.value)} placeholder="Cần để sử dụng dịch vụ." className="field" />
        </Field>
        <fieldset>
          <legend className="text-[14px] font-medium mb-1.5">Định dạng trình chứng minh</legend>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {FORMATS.map(([value, title, body]) => (
              <label
                key={value}
                className={`block cursor-pointer rounded-[var(--radius-ctl)] border px-4 py-3 ${format === value ? 'border-ink border-2 bg-bg-sunken' : 'border-line bg-white'}`}
              >
                <input
                  type="radio"
                  name="format"
                  value={value}
                  checked={format === value}
                  onChange={() => onFormat(value === 'w3c-vc')}
                  className="sr-only"
                />
                <span className="block text-[14px] font-semibold">{title}</span>
                <span className="block text-[13px] text-ink-3 mt-0.5">{body}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </div>
  )
}
