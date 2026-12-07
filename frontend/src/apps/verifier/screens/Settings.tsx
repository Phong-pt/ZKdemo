import { PageTitle } from '@/components/PortalShell'
import { Card } from '@/components/primitives'
import type { ActiveSchemaResponse } from '@/services/apiClient'

export interface SettingsProps {
  orgName: string
  orgEmail: string
  schema: ActiveSchemaResponse
}

export function Settings({ orgName, orgEmail, schema }: SettingsProps) {
  const rows: Array<[string, string, boolean?]> = [
    ['Tổ chức', orgName],
    ['Tài khoản', orgEmail],
    ['Schema', `${schema.name} ${schema.version}`],
    ['Nguồn schema', schema.source === 'chain' ? 'Registry trên blockchain' : 'Registry cục bộ'],
    ...(schema.schema_id ? [['Schema ID', schema.schema_id, true] as [string, string, boolean]] : []),
    ...(schema.issuer ? [['Issuer', schema.issuer, true] as [string, string, boolean]] : []),
  ]
  return (
    <div>
      <PageTitle title="Cài đặt" description="Tổ chức đang đăng nhập và schema mà cổng này đọc từ Issuer." />
      <Card padding="md">
        <dl>
          {rows.map(([label, value, mono]) => (
            <div key={label} className="grid sm:grid-cols-[180px_minmax(0,1fr)] gap-1 py-3 border-b border-line-2 last:border-0 text-[14px]">
              <dt className="text-ink-3">{label}</dt>
              <dd className={mono ? 'data break-all' : undefined}>{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  )
}
