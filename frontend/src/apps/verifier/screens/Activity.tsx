import { PageTitle } from '@/components/PortalShell'
import { Card } from '@/components/primitives'
import { HistoryTable } from '../components/HistoryTable'
import type { LogEntry } from '../types'

export interface ActivityProps {
  log: LogEntry[]
  onOpenDetail: (entry: LogEntry) => void
}

export function Activity({ log, onOpenDetail }: ActivityProps) {
  return (
    <div>
      <PageTitle title="Lịch sử" description="Mọi yêu cầu của tài khoản này và những gì đã nhận." />
      <Card>
        <HistoryTable log={log} onOpenDetail={onOpenDetail} />
      </Card>
    </div>
  )
}
