import { RESULT_CLASS, RESULT_LABEL, type LogEntry } from '../types'

export interface HistoryTableProps {
  log: LogEntry[]
  onOpenDetail: (entry: LogEntry) => void
  limit?: number
}

export function HistoryTable({ log, onOpenDetail, limit }: HistoryTableProps) {
  const rows = limit ? log.slice(0, limit) : log
  if (rows.length === 0) {
    return <p className="text-[14px] text-ink-3 py-6">Chưa có yêu cầu nào. Yêu cầu bạn tạo sẽ hiện ở đây.</p>
  }
  return (
    <div className="overflow-x-auto -mx-1">
      <table className="w-full text-[14px] text-left border-collapse min-w-[560px]">
        <thead>
          <tr className="text-[13px] text-ink-3 border-b border-line">
            <th className="font-medium py-2.5 px-1">Yêu cầu</th>
            <th className="font-medium py-2.5 px-1">Thời gian</th>
            <th className="font-medium py-2.5 px-1">Kết quả</th>
            <th className="font-medium py-2.5 px-1 text-right">Đã nhận</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              tabIndex={0}
              onClick={() => onOpenDetail(row)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onOpenDetail(row)
                }
              }}
              className="border-b border-line-2 cursor-pointer hover:bg-bg-sunken"
            >
              <td className="py-3 px-1">
                <div className="font-medium">{row.purpose}</div>
                <div className="data text-[11px] text-ink-4">{row.id.slice(0, 8)}</div>
              </td>
              <td className="py-3 px-1 text-ink-3 tabular-nums whitespace-nowrap">{row.date}</td>
              <td className={`py-3 px-1 font-medium ${RESULT_CLASS[row.result]}`}>{RESULT_LABEL[row.result]}</td>
              <td className="py-3 px-1 text-ink-3 text-right">{row.disclosed}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
