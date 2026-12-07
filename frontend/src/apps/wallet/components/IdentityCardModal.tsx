import { motion } from 'framer-motion'
import { useEffect } from 'react'
import { IdCard } from '@/components/IdCard'
import { Button } from '@/components/primitives'
import type { VerifiedIdentity } from '@/services/kycService'

export interface IdentityCardModalProps {
  identity: VerifiedIdentity
  hasPasskey: boolean
  onClose: () => void
}

export function IdentityCardModal({ identity, hasPasskey, onClose }: IdentityCardModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const rows: Array<[string, string | undefined]> = [
    ['Họ và tên', identity.name],
    ['Số định danh', identity.cccd],
    ['Ngày sinh', identity.dob],
    ['Giới tính', identity.sex],
    ['Quốc tịch', identity.nationality],
    ['Có giá trị đến', identity.expiry],
    ['Loại giấy tờ', identity.document],
    ['Bảo vệ bằng passkey', hasPasskey ? 'Có' : 'Không'],
  ]

  return (
    <div
      className="fixed inset-0 z-[60] overflow-auto bg-ink/45 flex items-start sm:items-center justify-center p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Chi tiết thẻ"
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        className="panel w-full max-w-[480px] p-6"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
      >
        <IdCard identity={identity} />
        <dl className="mt-6 text-[14px]">
          {rows
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 py-2.5 border-b border-line-2 last:border-0">
                <dt className="text-ink-3">{label}</dt>
                <dd className={label === 'Số định danh' ? 'data' : undefined}>{value}</dd>
              </div>
            ))}
        </dl>
        <Button variant="secondary" onClick={onClose} className="w-full mt-5">
          Đóng
        </Button>
      </motion.div>
    </div>
  )
}
