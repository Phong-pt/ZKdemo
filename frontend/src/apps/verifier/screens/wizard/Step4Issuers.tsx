import { useEffect, useState, type ReactNode } from 'react'
import { Notice } from '@/components/primitives'
import { addressUrl, readContractUrl } from '@/lib/explorer'
import { apiClient, type RegistrySchemasResponse } from '@/services/apiClient'

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid sm:grid-cols-[170px_minmax(0,1fr)] gap-1 py-2.5 border-t border-line-2 text-[13px]">
      <dt className="text-ink-3">{label}</dt>
      <dd className="data text-[12px] break-all">{children}</dd>
    </div>
  )
}

export function Step4Issuers() {
  const [registry, setRegistry] = useState<RegistrySchemasResponse | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    const refresh = () => {
      void apiClient.registrySchemas().then(
        (data) => {
          if (!active) return
          setRegistry(data)
          setError('')
        },
        (err: unknown) => {
          if (active) setError(err instanceof Error ? err.message : 'Không đọc được registry')
        },
      )
    }
    refresh()
    const timer = window.setInterval(refresh, 20_000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  const contract = registry?.registry_address
  const onChain = (id: string, href: string) =>
    contract ? (
      <a className="link" target="_blank" rel="noreferrer" href={href}>
        {id}
      </a>
    ) : (
      id
    )

  return (
    <div>
      <h2 className="text-[22px] font-semibold tracking-[-0.02em]">Issuer được tin cậy</h2>
      <p className="text-[14px] text-ink-3 mt-1.5">
        Cổng chỉ chấp nhận credential ký bằng khóa đã công bố trong registry dưới đây.
      </p>

      {error && <Notice tone="warn" className="mt-5">{error}</Notice>}
      {!registry && !error && <p className="mt-6 text-[14px] text-ink-3">Đang đọc registry…</p>}
      {registry && (
        <>
          <p className="mt-5 text-[13px] text-ink-3">
            {contract ? (
              <>
                {registry.chain}, chain ID {registry.chain_id}. Hợp đồng{' '}
                <a className="link data text-[12px]" target="_blank" rel="noreferrer" href={addressUrl(contract)}>
                  {contract}
                </a>
              </>
            ) : (
              'Registry cục bộ của NX Cred, chưa công bố lên blockchain.'
            )}
          </p>
          {registry.schemas.length === 0 && <p className="mt-4 text-[14px] text-ink-3">Registry chưa có schema nào.</p>}
          <div className="mt-4 flex flex-col gap-4">
            {registry.schemas.map((schema) => {
              const hasKey = schema.credential_definitions.length > 0
              return (
                <section key={schema.id} className="border border-line rounded-[var(--radius-ctl)] bg-white px-5 py-4">
                  <div className="flex justify-between gap-3 flex-wrap items-baseline">
                    <h3 className="font-semibold">
                      {schema.name} <span className="text-ink-3 font-normal">phiên bản {schema.version}</span>
                    </h3>
                    <span className={`text-[13px] font-medium ${hasKey ? 'text-green' : 'text-amber'}`}>
                      {hasKey ? 'Đã có schema và khóa Issuer' : 'Có schema, thiếu khóa Issuer'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-3 mb-3">
                    {schema.attributes.map((attribute) => (
                      <span key={attribute} className="data text-[12px] rounded-[4px] bg-bg-sunken border border-line-2 px-2 py-0.5">
                        {attribute}
                      </span>
                    ))}
                  </div>
                  <dl>
                    <Row label="Issuer">{onChain(schema.issuer, addressUrl(schema.issuer))}</Row>
                    <Row label="Schema ID">{contract ? onChain(schema.id, readContractUrl(contract)) : schema.id}</Row>
                    <Row label="Fingerprint">{schema.fingerprint}</Row>
                    {schema.credential_definitions.map((credDef) => (
                      <Row key={credDef.id} label="Credential definition">
                        {contract ? onChain(credDef.id, readContractUrl(contract)) : credDef.id}
                      </Row>
                    ))}
                  </dl>
                </section>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
