import { PageTitle } from '@/components/PortalShell'
import { Button, Card } from '@/components/primitives'
import { HistoryTable } from '../components/HistoryTable'
import type { LogEntry } from '../types'

export interface DashboardProps {
  activeCount: number
  completedCount: number
  successRate: number
  log: LogEntry[]
  onCreateRequest: () => void
  onViewAllActivity: () => void
  onOpenDetail: (entry: LogEntry) => void
}

export function Dashboard({
  activeCount,
  completedCount,
  successRate,
  log,
  onCreateRequest,
  onViewAllActivity,
  onOpenDetail,
}: DashboardProps) {
  const declined = log.filter((entry) => entry.result === 'Declined').length
  const stats: Array<[string, string | number]> = [
    ['Đang chờ ví', activeCount],
    ['Đã xác minh', completedCount],
    ['Bị từ chối', declined],
    ['Tỉ lệ thành công', log.length ? `${successRate}%` : '—'],
  ]

  return (
    <div>
      <PageTitle
        title="Xác minh căn cước"
        description="Hỏi đúng thông tin bạn cần. Người dùng duyệt trên ví, bạn nhận kết quả đã kiểm tra chữ ký."
        action={<Button onClick={onCreateRequest}>Tạo yêu cầu</Button>}
      />

      <dl className="grid grid-cols-2 lg:grid-cols-4 border-y border-line">
        {stats.map(([label, value], i) => (
          <div key={label} className={`py-5 px-1 lg:px-5 ${i > 0 ? 'lg:border-l border-line' : ''} ${i % 2 ? 'max-lg:pl-5 max-lg:border-l' : ''}`}>
            <dt className="text-[13px] text-ink-3">{label}</dt>
            <dd className="text-[30px] font-semibold tabular-nums tracking-[-0.02em] mt-0.5">{value}</dd>
          </div>
        ))}
      </dl>

      <Card className="mt-8">
        <div className="flex justify-between items-baseline mb-3">
          <h2 className="text-[18px] font-semibold">Gần đây</h2>
          {log.length > 6 && (
            <button type="button" onClick={onViewAllActivity} className="link text-[14px]">
              Xem tất cả
            </button>
          )}
        </div>
        <HistoryTable log={log} limit={6} onOpenDetail={onOpenDetail} />
      </Card>
    </div>
  )
}
