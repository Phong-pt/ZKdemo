import { Card } from '@/components/primitives'
import { KycProgressHeader } from '../components/KycProgressHeader'

export interface KycDocPickerProps {
  onPickDocument: () => void
}

const UNSUPPORTED = ['Bằng lái xe', 'Hộ chiếu']

export function KycDocPicker({ onPickDocument }: KycDocPickerProps) {
  return (
    <Card padding="none" className="w-full max-w-[640px] mt-6 overflow-hidden">
      <KycProgressHeader step={1} total={3} />

      <div className="px-8 max-sm:px-5 py-8">
        <h1 className="text-[24px] font-semibold tracking-[-0.02em]">Chọn giấy tờ</h1>
        <p className="text-[14px] text-ink-3 mt-1.5">Issuer đối chiếu thông tin trên giấy tờ với hồ sơ gốc trước khi cấp thẻ.</p>

        <div className="flex flex-col gap-2.5 mt-6">
          <button
            type="button"
            onClick={onPickDocument}
            className="flex items-center gap-4 p-4 border-2 border-ink rounded-[var(--radius-ctl)] bg-white text-left hover:bg-bg-sunken transition-colors"
          >
            <span className="w-[52px] aspect-[85.6/54] rounded-[4px] bg-ink flex-none relative overflow-hidden">
              <span className="absolute left-[10%] top-[30%] w-[24%] h-[46%] bg-white/30 rounded-[2px]" />
            </span>
            <span className="flex-1">
              <span className="block font-medium">Căn cước công dân gắn chip</span>
              <span className="block text-[13px] text-ink-3">Quét mặt trước, mặt sau và khuôn mặt bằng điện thoại</span>
            </span>
            <span className="text-ink-3" aria-hidden>
              ›
            </span>
          </button>

          {UNSUPPORTED.map((label) => (
            <div
              key={label}
              className="flex items-center gap-4 p-4 border border-line-2 rounded-[var(--radius-ctl)] text-ink-4"
              aria-disabled
            >
              <span className="w-[52px] aspect-[85.6/54] rounded-[4px] border border-line flex-none" />
              <span className="flex-1">{label}</span>
              <span className="text-[13px]">Chưa hỗ trợ</span>
            </div>
          ))}
        </div>
      </div>
    </Card>
  )
}
