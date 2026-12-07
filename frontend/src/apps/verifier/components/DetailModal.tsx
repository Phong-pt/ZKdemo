import { motion } from 'framer-motion'
import { useEffect } from 'react'
import { Button } from '@/components/primitives'
import { RESULT_CLASS, RESULT_LABEL, type LogEntry } from '../types'

export interface DetailModalProps {
  entry: LogEntry
  onClose: () => void
}

export function DetailModal({ entry, onClose }: DetailModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const rows: Array<[string, string]> = [
    ['Yêu cầu', entry.request],
    ['Đã nhận giá trị', entry.revealed],
    ['Đã chứng minh', entry.proven],
    ['Không nhận', entry.withheld],
  ]

  return (
    <div
      className="fixed inset-0 z-[60] overflow-auto bg-ink/45 flex items-start sm:items-center justify-center p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-title"
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        className="panel w-full max-w-[480px] p-7"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
      >
        <div className="flex justify-between items-start gap-4">
          <div>
            <h2 id="detail-title" className="text-[20px] font-semibold tracking-[-0.02em]">
              {entry.purpose}
            </h2>
            <div className="text-[13px] text-ink-3 mt-0.5">{entry.date}</div>
          </div>
          <span className={`text-[14px] font-medium ${RESULT_CLASS[entry.result]}`}>{RESULT_LABEL[entry.result]}</span>
        </div>
        <dl className="mt-6">
          {rows.map(([label, value]) => (
            <div key={label} className="py-3 border-t border-line-2">
              <dt className="text-[13px] text-ink-3">{label}</dt>
              <dd className="text-[14px] mt-0.5">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="data text-[11px] text-ink-4 mt-3 break-all">{entry.id}</div>
        <Button variant="secondary" onClick={onClose} className="w-full mt-5">
          Đóng
        </Button>
      </motion.div>
    </div>
  )
}
