import { PageTitle } from '@/components/PortalShell'
import { TEMPLATES, type Template } from '../types'

export interface TemplatesProps {
  onUse: (template: Template) => void
}

export function Templates({ onUse }: TemplatesProps) {
  return (
    <div>
      <PageTitle title="Mẫu yêu cầu" description="Chọn một mẫu để mở thẳng bước xem lại, sửa được trước khi tạo." />
      <ul className="panel divide-y divide-line-2">
        {TEMPLATES.map((t) => (
          <li key={t.name}>
            <button
              type="button"
              onClick={() => onUse(t)}
              className="w-full text-left px-6 max-sm:px-4 py-5 grid sm:grid-cols-[minmax(0,1fr)_220px] gap-x-8 gap-y-2 hover:bg-bg-sunken transition-colors"
            >
              <span>
                <span className="block font-semibold">{t.name}</span>
                <span className="block text-[14px] text-ink-3 mt-0.5">{t.desc}</span>
              </span>
              <span className="text-[13px] grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 content-center">
                <span className="text-ink-3">Chứng minh</span>
                <span className="text-blue">{t.proves}</span>
                <span className="text-ink-3">Nhận</span>
                <span>{t.reveals}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
